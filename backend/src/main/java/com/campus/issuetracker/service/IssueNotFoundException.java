package com.campus.issuetracker.service;

public class IssueNotFoundException extends RuntimeException {

    public IssueNotFoundException(Long id) {
        super("Issue with id " + id + " was not found");
    }
}
