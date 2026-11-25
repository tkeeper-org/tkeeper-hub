--liquibase formatted sql

--changeset tkeeper-hub:1-operation-storage dbms:postgresql
CREATE TABLE hub_operation
(
    operation_id               VARCHAR(36) PRIMARY KEY,
    owner_issuer               VARCHAR(2048) NOT NULL,
    owner_subject              VARCHAR(512)  NOT NULL,
    owner_scope                VARCHAR(64)   NOT NULL,
    coordinator_origin         VARCHAR(2048) NOT NULL,
    operation_type             VARCHAR(128)  NOT NULL,
    command_id                 VARCHAR(64)   NOT NULL,
    request_json               TEXT          NOT NULL,
    request_fingerprint        VARCHAR(64)   NOT NULL,
    idempotency_scope          VARCHAR(64)   NOT NULL,
    mandate                    TEXT,
    approval_workflow          BOOLEAN       NOT NULL DEFAULT FALSE,
    automatic_execution        BOOLEAN       NOT NULL DEFAULT FALSE,
    requirements_json          TEXT          NOT NULL,
    expires_at                 TIMESTAMP(6)  NOT NULL,
    approval_preparation_json  TEXT,
    approval_preparation_error VARCHAR(128),
    approval_expires_at        TIMESTAMP(6),
    execution_deadline         TIMESTAMP(6) GENERATED ALWAYS AS (LEAST(expires_at, approval_expires_at)) STORED,
    request_key_id             TEXT GENERATED ALWAYS AS (request_json::jsonb ->> 'keyId') STORED,
    request_mode               TEXT GENERATED ALWAYS AS (request_json::jsonb ->> 'mode') STORED,
    operation_kind             TEXT GENERATED ALWAYS AS (
        CASE
            WHEN operation_type = 'dkg' AND request_json::jsonb ->> 'mode' IN ('CREATE', 'REFRESH', 'ROTATE')
                THEN 'key.' || lower(request_json::jsonb ->> 'mode')
            WHEN operation_type = 'sign'
                AND jsonb_typeof(request_json::jsonb #> '{command,type}') = 'string'
                AND length(request_json::jsonb #>> '{command,type}') <= 128
                AND request_json::jsonb #>> '{command,type}' ~ '^[a-z0-9]+([.-][a-z0-9]+)*$'
                THEN 'intent:' || (request_json::jsonb #>> '{command,type}')
            ELSE operation_type
        END
    ) STORED,
    code_call                  BOOLEAN       NOT NULL DEFAULT FALSE,
    policy_baseline_json       TEXT,
    state                      VARCHAR(32)   NOT NULL,
    version                    BIGINT        NOT NULL,
    created_at                 TIMESTAMP(6)  NOT NULL,
    updated_at                 TIMESTAMP(6)  NOT NULL,
    response_status            INTEGER,
    response_json              TEXT,
    response_headers_json      TEXT,
    error_code                 VARCHAR(128),
    error_message              VARCHAR(1024),
    CONSTRAINT uq_hub_operation_idempotency UNIQUE (idempotency_scope),
    CONSTRAINT ck_hub_operation_command_id CHECK (command_id ~ '^[A-Z][A-Z0-9_]{0,63}$'),
    CONSTRAINT ck_hub_operation_version CHECK (version >= 0),
    CONSTRAINT ck_hub_operation_pending_workflow CHECK (state NOT IN ('WAITING_APPROVALS', 'READY') OR approval_workflow),
    CONSTRAINT ck_hub_operation_mandate_lifetime CHECK (
        (mandate IS NOT NULL) = (approval_workflow AND state IN ('WAITING_APPROVALS', 'READY', 'EXECUTING'))
    ),
    CONSTRAINT ck_hub_operation_preparation_lifetime CHECK (approval_preparation_json IS NULL OR mandate IS NOT NULL),
    CONSTRAINT ck_hub_operation_automatic_workflow CHECK (NOT automatic_execution OR approval_workflow),
    CONSTRAINT ck_hub_operation_state CHECK (
        state IN ('WAITING_APPROVALS', 'READY', 'EXECUTING', 'SUCCEEDED',
                  'FAILED', 'OUTCOME_UNKNOWN', 'CANCELLED', 'EXPIRED')
    ),
    CONSTRAINT ck_hub_operation_response_status CHECK (response_status BETWEEN 100 AND 599)
);

CREATE INDEX ix_hub_operation_created
    ON hub_operation (owner_scope, created_at, operation_id);

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX ix_hub_operation_journal_created ON hub_operation (created_at DESC, operation_id DESC);
CREATE INDEX ix_hub_operation_state_created ON hub_operation (state, created_at DESC, operation_id DESC);
CREATE INDEX ix_hub_operation_kind_created ON hub_operation (operation_kind, created_at DESC, operation_id DESC);
CREATE INDEX ix_hub_operation_journal_search ON hub_operation USING gin (
    (lower(operation_id || chr(31) || operation_type || chr(31) || owner_subject || chr(31) || coalesce(request_key_id, ''))) gin_trgm_ops
);
CREATE INDEX ix_hub_operation_approval_credentials ON hub_operation USING gin (
    jsonb_path_query_array(requirements_json::jsonb, '$[*].keys[*].webAuthn.credentialId')
);
CREATE INDEX ix_hub_operation_state_expiry
    ON hub_operation (execution_deadline, operation_id) WHERE state IN ('WAITING_APPROVALS', 'READY');
CREATE INDEX ix_hub_operation_running ON hub_operation (updated_at, operation_id) WHERE state = 'EXECUTING';
CREATE INDEX ix_hub_operation_automatic_ready
    ON hub_operation (coordinator_origin, updated_at, operation_id) WHERE automatic_execution AND state = 'READY';

CREATE TABLE hub_outbox
(
    event_id          VARCHAR(36) PRIMARY KEY,
    operation_id      VARCHAR(36)  NOT NULL,
    operation_type    VARCHAR(128) NOT NULL,
    operation_state   VARCHAR(32)  NOT NULL,
    operation_version BIGINT       NOT NULL,
    occurred_at       TIMESTAMP(6) NOT NULL,
    event_type        VARCHAR(64)  NOT NULL,
    actor_issuer      VARCHAR(2048),
    actor_subject     VARCHAR(512),

    CONSTRAINT fk_hub_outbox_operation FOREIGN KEY (operation_id)
        REFERENCES hub_operation (operation_id),
    CONSTRAINT uq_hub_outbox_operation_version UNIQUE (operation_id, operation_version),
    CONSTRAINT ck_hub_outbox_version CHECK (operation_version >= 0),
    CONSTRAINT ck_hub_outbox_state CHECK (
        operation_state IN ('WAITING_APPROVALS', 'READY', 'EXECUTING', 'SUCCEEDED',
                            'FAILED', 'OUTCOME_UNKNOWN', 'CANCELLED', 'EXPIRED')
    )
);
