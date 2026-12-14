-- The garage member who takes the job (null = not assigned yet).
ALTER TABLE servicerequest.service_requests ADD COLUMN assignee_id BIGINT;
CREATE INDEX ix_service_requests_assignee ON servicerequest.service_requests (organization_id, assignee_id)
    WHERE assignee_id IS NOT NULL;
