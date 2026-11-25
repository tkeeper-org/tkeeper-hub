--liquibase formatted sql

--changeset tkeeper-hub:3-approver-invitations dbms:postgresql
CREATE TABLE hub_approver_invitation (
    invitation_id VARCHAR(36) PRIMARY KEY,
    token_hash CHAR(64) NOT NULL UNIQUE,
    created_by_issuer VARCHAR(2048) NOT NULL,
    created_by_subject VARCHAR(512) NOT NULL,
    coordinator_origin VARCHAR(2048) NOT NULL,
    target_subject VARCHAR(512),
    metadata_json TEXT NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    registration_id VARCHAR(128),
    approver_id VARCHAR(128),
    public_key_json TEXT,
    enrolled_by_issuer VARCHAR(2048),
    enrolled_by_subject VARCHAR(512),
    enrolled_owner_scope CHAR(64),
    credential_digest CHAR(64),
    enrollment_attempts INTEGER NOT NULL DEFAULT 0 CHECK (enrollment_attempts >= 0),
    enrolled_at TIMESTAMP(6),
    response_status INTEGER CHECK (response_status BETWEEN 200 AND 299),
    response_json TEXT,
    response_headers_json TEXT,
    CONSTRAINT ck_hub_approver_enrollment_owner CHECK (
        (enrolled_by_issuer IS NULL AND enrolled_by_subject IS NULL AND enrolled_owner_scope IS NULL AND credential_digest IS NULL)
        OR (enrolled_by_issuer IS NOT NULL AND enrolled_by_subject IS NOT NULL AND enrolled_owner_scope IS NOT NULL AND credential_digest IS NOT NULL)
    ),
    CONSTRAINT ck_hub_approver_enrollment_result CHECK (
        (response_json IS NULL AND response_status IS NULL AND enrolled_at IS NULL)
        OR (response_json IS NOT NULL AND response_status IS NOT NULL AND enrolled_at IS NOT NULL AND credential_digest IS NOT NULL)
    )
);

CREATE INDEX ix_hub_approver_invitation_list ON hub_approver_invitation (coordinator_origin, created_at, invitation_id);

CREATE INDEX ix_hub_approver_enrollment_owner
    ON hub_approver_invitation (enrolled_owner_scope, coordinator_origin, enrolled_at, invitation_id) WHERE response_json IS NOT NULL;
