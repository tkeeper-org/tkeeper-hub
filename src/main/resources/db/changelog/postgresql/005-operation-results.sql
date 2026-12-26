--liquibase formatted sql

--changeset tkeeper-hub:5-operation-results dbms:postgresql
CREATE TABLE hub_operation_result
(
    operation_id VARCHAR(36) PRIMARY KEY REFERENCES hub_operation (operation_id) ON DELETE CASCADE,
    result_json  TEXT         NOT NULL,
    expires_at   TIMESTAMP(6) NOT NULL
);

CREATE INDEX ix_hub_operation_result_expiry ON hub_operation_result (expires_at);
