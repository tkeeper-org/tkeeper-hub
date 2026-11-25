--liquibase formatted sql

--changeset tkeeper-hub:4-approval-collection dbms:postgresql
CREATE TABLE hub_approval_challenge
(
    approval_id   VARCHAR(36) PRIMARY KEY,
    operation_id  VARCHAR(36)   NOT NULL REFERENCES hub_operation (operation_id),
    key_id        CHAR(64)      NOT NULL,
    owner_issuer  VARCHAR(2048) NOT NULL,
    owner_subject VARCHAR(512)  NOT NULL,
    expires_at    TIMESTAMP(6)  NOT NULL
);

CREATE INDEX ix_hub_approval_challenge_operation ON hub_approval_challenge (operation_id);

CREATE TABLE hub_approval_receipt
(
    operation_id  VARCHAR(36)   NOT NULL REFERENCES hub_operation (operation_id),
    key_id        CHAR(64)      NOT NULL,
    owner_issuer  VARCHAR(2048) NOT NULL,
    owner_subject VARCHAR(512)  NOT NULL,
    proof_json    TEXT,
    proof_digest  CHAR(64)      NOT NULL,
    PRIMARY KEY (operation_id, key_id)
);

CREATE INDEX ix_hub_approval_receipt_actor ON hub_approval_receipt (owner_issuer, owner_subject, operation_id);
