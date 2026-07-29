CREATE TABLE scan_grade_breakdown (
    id         UUID PRIMARY KEY,
    scan_id    UUID NOT NULL REFERENCES scans (id) ON DELETE CASCADE,
    grade      VARCHAR(5) NOT NULL,
    husk_count INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_scan_grade_breakdown_scan_id ON scan_grade_breakdown (scan_id);
