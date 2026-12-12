-- Starting rows for the lookup tables. The ids matter: the schema defaults
-- use them (User.roleId = 2 is MEMBER, Trip.statusId = 1, Booking.statusId = 1).
-- ON CONFLICT makes it safe to run on a database that already has the rows.
INSERT INTO "Role" ("id", "name") VALUES (1, 'ADMIN'), (2, 'MEMBER')
  ON CONFLICT ("id") DO NOTHING;
INSERT INTO "TripStatus" ("id", "name") VALUES (1, 'SCHEDULED'), (2, 'CANCELLED'), (3, 'COMPLETED')
  ON CONFLICT ("id") DO NOTHING;
INSERT INTO "BookingStatus" ("id", "name") VALUES (1, 'CONFIRMED'), (2, 'CANCELLED')
  ON CONFLICT ("id") DO NOTHING;

-- Keep the auto-numbering after the rows we inserted.
SELECT setval(pg_get_serial_sequence('"Role"', 'id'), 2);
SELECT setval(pg_get_serial_sequence('"TripStatus"', 'id'), 3);
SELECT setval(pg_get_serial_sequence('"BookingStatus"', 'id'), 2);
