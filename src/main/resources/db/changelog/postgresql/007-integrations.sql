--liquibase formatted sql

--changeset tkeeper-hub:7-integrations dbms:postgresql
CREATE TABLE hub_integration
(
    integration_id     VARCHAR(32)  PRIMARY KEY,
    enabled            BOOLEAN      NOT NULL,
    events_json        TEXT         NOT NULL,
    values_json        TEXT         NOT NULL,
    secrets_json       TEXT         NOT NULL,
    revision           BIGINT       NOT NULL,
    updated_at         TIMESTAMP(6) NOT NULL,
    updated_by_issuer  TEXT         NOT NULL,
    updated_by_subject TEXT         NOT NULL,
    CONSTRAINT ck_hub_integration_revision CHECK (revision > 0)
);

ALTER TABLE hub_slack_delivery RENAME TO hub_alert_delivery;
ALTER TABLE hub_alert_delivery ADD COLUMN integration_id VARCHAR(32) NOT NULL DEFAULT 'slack';
ALTER TABLE hub_alert_delivery ALTER COLUMN integration_id DROP DEFAULT;
ALTER TABLE hub_alert_delivery DROP CONSTRAINT hub_slack_delivery_pkey;
ALTER TABLE hub_alert_delivery ADD PRIMARY KEY (operation_id, integration_id, event);
ALTER TABLE hub_alert_delivery RENAME CONSTRAINT ck_hub_slack_delivery_event TO ck_hub_alert_delivery_event;
ALTER TABLE hub_alert_delivery RENAME CONSTRAINT ck_hub_slack_delivery_state TO ck_hub_alert_delivery_state;
ALTER TABLE hub_alert_delivery RENAME CONSTRAINT ck_hub_slack_delivery_attempts TO ck_hub_alert_delivery_attempts;

DROP INDEX ix_hub_slack_delivery_due;
CREATE INDEX ix_hub_alert_delivery_due ON hub_alert_delivery (integration_id, next_attempt_at) WHERE state = 'PENDING';
