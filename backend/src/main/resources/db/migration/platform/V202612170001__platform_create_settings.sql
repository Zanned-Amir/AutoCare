-- One row each, edited from the backoffice "Paramètres" and "Développeur" pages.
CREATE TABLE platform.general_settings (
    id             SMALLINT PRIMARY KEY CHECK (id = 1),
    platform_name  VARCHAR(80)  NOT NULL,
    tagline        VARCHAR(160),
    contact_email  VARCHAR(160),
    contact_phone  VARCHAR(32),
    whatsapp_phone VARCHAR(32),
    address        VARCHAR(255),
    support_hours  VARCHAR(160),
    default_locale VARCHAR(5)   NOT NULL DEFAULT 'fr' CHECK (default_locale IN ('fr', 'ar', 'en')),
    facebook_url   VARCHAR(255),
    instagram_url  VARCHAR(255),
    updated_by     BIGINT,
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO platform.general_settings (id, platform_name, tagline, contact_email, support_hours)
VALUES (1, 'AutoCare TN', 'Entretien et diagnostic auto en Tunisie', 'support@autocare.tn',
        'Lun–Ven 08:00–18:00, Sam 08:00–13:00');

CREATE TABLE platform.developer_settings (
    id                     SMALLINT PRIMARY KEY CHECK (id = 1),
    maintenance_mode       BOOLEAN      NOT NULL DEFAULT false,
    maintenance_message    VARCHAR(500),
    signups_enabled        BOOLEAN      NOT NULL DEFAULT true,
    garage_signups_enabled BOOLEAN      NOT NULL DEFAULT true,
    bookings_enabled       BOOLEAN      NOT NULL DEFAULT true,
    reviews_enabled        BOOLEAN      NOT NULL DEFAULT true,
    assistant_enabled      BOOLEAN      NOT NULL DEFAULT true,
    emails_enabled         BOOLEAN      NOT NULL DEFAULT true,
    updated_by             BIGINT,
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO platform.developer_settings (id) VALUES (1);
