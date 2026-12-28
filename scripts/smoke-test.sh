#!/usr/bin/env bash
# End-to-end API smoke test against a running backend + PostgreSQL instance.
# Usage: BASE_URL=http://localhost:8080 ./scripts/smoke-test.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
STUDENT="${STUDENT_CREDENTIALS:-student:student123}"
ADMIN="${ADMIN_CREDENTIALS:-admin:admin123}"
BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT

check_status() {
  local expected="$1"; shift
  local label="$1"; shift
  local actual
  actual="$(curl -s -o "$BODY" -w '%{http_code}' "$@")"
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL [$label]: expected HTTP $expected, got $actual" >&2
    cat "$BODY" >&2
    exit 1
  fi
  echo "PASS [$label]: HTTP $actual"
}

check_json() {
  python3 - "$BODY" "$@" <<'PY'
import json, sys
body = json.load(open(sys.argv[1]))
expr = sys.argv[2]
ok = eval(expr, {"__builtins__": {}, "len": len, "all": all, "any": any}, {"body": body})
if not ok:
    print(f"FAIL [{sys.argv[3]}]: JSON assertion failed: {expr}", file=sys.stderr)
    print(json.dumps(body, indent=2), file=sys.stderr)
    sys.exit(1)
print(f"PASS [{sys.argv[3]}]: {expr}")
PY
}

check_status 200 "health" "$BASE_URL/api/health"
check_json 'body.get("status") == "UP"' "health"

check_status 401 "unauthenticated list" "$BASE_URL/api/issues"
check_json 'body.get("code") == "UNAUTHORIZED"' "unauthenticated error contract"

check_status 200 "paginated sorted list" -u "$STUDENT" "$BASE_URL/api/issues?size=3&sortBy=title&sortDir=asc"
check_json 'len(body["items"]) == 3 and body["totalElements"] >= 8 and body["sort"] == "title,asc" and body["page"] == 0' "pagination and sorting"

check_status 200 "status + search filter" -u "$STUDENT" "$BASE_URL/api/issues?status=IN_PROGRESS&q=wi-fi"
check_json 'body["totalElements"] >= 1 and all(i["status"] == "IN_PROGRESS" for i in body["items"])' "status and search"

check_status 200 "empty list" -u "$STUDENT" "$BASE_URL/api/issues?q=__no_such_issue__"
check_json 'body["items"] == [] and body["totalElements"] == 0 and body["totalPages"] == 0 and body["last"] is True' "zero-item state"

check_status 400 "invalid status param" -u "$STUDENT" "$BASE_URL/api/issues?status=INVALID"
check_json 'body.get("code") == "INVALID_QUERY_PARAMETER"' "invalid query error"

check_status 400 "validation error" -u "$STUDENT" -X POST -H 'Content-Type: application/json' \
  -d '{"title":"   ","description":""}' "$BASE_URL/api/issues"
check_json 'body.get("code") == "VALIDATION_ERROR" and len(body.get("fieldErrors", [])) == 2' "field errors"

check_status 400 "malformed json" -u "$STUDENT" -X POST -H 'Content-Type: application/json' \
  -d '{not-json' "$BASE_URL/api/issues"
check_json 'body.get("code") == "MALFORMED_REQUEST"' "malformed body error"

check_status 201 "create issue" -u "$STUDENT" -X POST -H 'Content-Type: application/json' \
  -d '{"title":"Smoke test issue","description":"Automated verification","priority":"HIGH"}' "$BASE_URL/api/issues"
check_json 'body.get("status") == "OPEN" and body.get("priority") == "HIGH" and body.get("id") is not None' "created payload"
CREATED_ID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$BODY")"

check_status 200 "get created issue" -u "$STUDENT" "$BASE_URL/api/issues/$CREATED_ID"
check_status 200 "patch close issue" -u "$STUDENT" -X PATCH -H 'Content-Type: application/json' \
  -d '{"status":"CLOSED"}' "$BASE_URL/api/issues/$CREATED_ID"
check_json 'body.get("status") == "CLOSED" and body["updatedAt"] >= body["createdAt"]' "updated timestamps"

check_status 403 "student delete forbidden" -u "$STUDENT" -X DELETE "$BASE_URL/api/issues/$CREATED_ID"
check_json 'body.get("code") == "FORBIDDEN"' "role-based access"

check_status 204 "admin delete" -u "$ADMIN" -X DELETE "$BASE_URL/api/issues/$CREATED_ID"
check_status 404 "deleted issue not found" -u "$STUDENT" "$BASE_URL/api/issues/$CREATED_ID"
check_json 'body.get("code") == "NOT_FOUND"' "missing record error"

echo "All smoke checks passed."
