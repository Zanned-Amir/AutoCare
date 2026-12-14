-- Walk-ins: bookings the garage enters itself for a customer without the app.
-- They have no user or vehicle, only what the garage typed.
ALTER TABLE servicerequest.service_requests
    ALTER COLUMN user_id DROP NOT NULL,
    ALTER COLUMN vehicle_id DROP NOT NULL,
    ADD COLUMN walk_in_name    VARCHAR(120),
    ADD COLUMN walk_in_phone   VARCHAR(30),
    ADD COLUMN walk_in_vehicle VARCHAR(120),
    ADD COLUMN walk_in_plate   VARCHAR(20),
    ADD CONSTRAINT ck_service_requests_customer
        CHECK ((user_id IS NOT NULL AND vehicle_id IS NOT NULL) OR walk_in_name IS NOT NULL);
