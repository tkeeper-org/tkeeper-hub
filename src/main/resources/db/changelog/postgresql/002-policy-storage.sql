--liquibase formatted sql

--changeset tkeeper-hub:2-policy-storage dbms:postgresql
CREATE TABLE hub_policy_draft (
    policy_id VARCHAR(255) PRIMARY KEY,
    authority_type VARCHAR(128) NOT NULL,
    authority_version VARCHAR(255) NOT NULL,
    source TEXT NOT NULL,
    revision BIGINT NOT NULL CHECK (revision > 0),
    updated_at TIMESTAMP(6) NOT NULL,
    updated_by_issuer VARCHAR(2048) NOT NULL,
    updated_by_subject VARCHAR(512) NOT NULL
);

CREATE TABLE hub_policy_version (
    release_id VARCHAR(36) COLLATE "C" PRIMARY KEY,
    policy_id VARCHAR(255) NOT NULL,
    authority_type VARCHAR(128) NOT NULL,
    authority_version VARCHAR(255) NOT NULL,
    source TEXT NOT NULL,
    source_digest VARCHAR(71) NOT NULL,
    registry_url VARCHAR(2048) NOT NULL,
    repository VARCHAR(255) NOT NULL,
    manifest BYTEA NOT NULL,
    manifest_digest VARCHAR(71) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    created_by_issuer VARCHAR(2048) NOT NULL,
    created_by_subject VARCHAR(512) NOT NULL,
    CONSTRAINT uq_hub_policy_version UNIQUE (policy_id, authority_version)
);

CREATE INDEX ix_hub_policy_version_list ON hub_policy_version (policy_id, created_at DESC, release_id DESC);
CREATE INDEX ix_hub_policy_version_digest ON hub_policy_version (manifest_digest);
CREATE INDEX ix_hub_policy_version_source_digest ON hub_policy_version (source_digest, registry_url, repository);
CREATE INDEX ix_hub_policy_version_repository ON hub_policy_version (registry_url, repository, release_id);
