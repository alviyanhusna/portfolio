CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(120) UNIQUE NOT NULL,
    title VARCHAR(180) NOT NULL,
    summary TEXT NOT NULL,
    tech_stack TEXT[] DEFAULT '{}',
    repo_url TEXT,
    live_url TEXT,
    cover_url TEXT,
    cover_public_id TEXT,
    is_published BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
    id SERIAL PRIMARY KEY,
    project_id INT REFERENCES projects(id) ON DELETE SET NULL,
    secure_url TEXT NOT NULL,
    public_id TEXT UNIQUE NOT NULL,
    resource_type VARCHAR(30) DEFAULT 'image', -- 'image' | 'raw' (pdf/dokumen)
    format VARCHAR(20),
    bytes INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_messages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_published ON projects (is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_media_project_id ON media_assets (project_id);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages (created_at DESC);
