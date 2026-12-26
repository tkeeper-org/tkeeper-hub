--liquibase formatted sql

--changeset tkeeper-hub:6-slack-delivery dbms:postgresql
CREATE TABLE hub_slack_delivery
(
    operation_id    VARCHAR(36)  NOT NULL REFERENCES hub_operation (operation_id) ON DELETE CASCADE,
    event           VARCHAR(32)  NOT NULL,
    state           VARCHAR(16)  NOT NULL,
    attempts        INTEGER      NOT NULL DEFAULT 0,
    rate_limited    BOOLEAN      NOT NULL DEFAULT FALSE,
    next_attempt_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (operation_id, event),
    CONSTRAINT ck_hub_slack_delivery_event CHECK (event IN ('APPROVAL_REQUIRED', 'FAILED', 'EXPIRED')),
    CONSTRAINT ck_hub_slack_delivery_state CHECK (state IN ('PENDING', 'SENT', 'SKIPPED', 'FAILED')),
    CONSTRAINT ck_hub_slack_delivery_attempts CHECK (attempts >= 0)
);

CREATE INDEX ix_hub_slack_delivery_due ON hub_slack_delivery (next_attempt_at) WHERE state = 'PENDING';
CREATE INDEX ix_hub_operation_approval_outcome
    ON hub_operation (updated_at) WHERE automatic_execution AND state IN ('FAILED', 'OUTCOME_UNKNOWN', 'EXPIRED');
