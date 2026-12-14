-- Phones that receive push notifications (Expo push tokens). One token = one app install;
-- it moves to the last user who signed in on that phone.
CREATE TABLE notification.push_devices (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    token      VARCHAR(200) NOT NULL UNIQUE,
    platform   VARCHAR(10)  NOT NULL,
    locale     VARCHAR(5)   NOT NULL DEFAULT 'fr',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_push_devices_user ON notification.push_devices (user_id);
