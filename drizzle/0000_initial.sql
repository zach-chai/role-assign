CREATE TABLE `rooms` (
  `code`       text PRIMARY KEY NOT NULL,
  `host_id`    text NOT NULL,
  `status`     text NOT NULL DEFAULT 'waiting',
  `created_at` integer NOT NULL
);

CREATE TABLE `players` (
  `id`        text PRIMARY KEY NOT NULL,
  `room_code` text NOT NULL REFERENCES `rooms`(`code`),
  `name`      text NOT NULL,
  `is_host`   integer NOT NULL DEFAULT 0,
  `role_id`   text
);
