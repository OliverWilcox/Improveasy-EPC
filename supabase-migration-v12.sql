-- Add type column to messages for distinguishing ticket replies
alter table messages add column if not exists type text;
