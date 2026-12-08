-- Apply only to plotart-studio-sandbox.
INSERT INTO artists (id, slug, email, display_name, founding, account_status, created_at, updated_at)
VALUES ('apilotcolin', 'login-pilot', 'colin@plotnua.ie', 'PlotArt Login Pilot', 0, 'invited',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT(id) DO NOTHING;
