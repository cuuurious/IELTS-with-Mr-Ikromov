-- migration 165 (2026-12-25): the Foundation pages of 25 Dec lock the Speaking ideas, reasons, useful language and
-- vocabulary until Speaking is passed. Their keys are stored like the other reveal keys (part = 'speak'), but the table
-- only allowed the six older parts, so seed4 was refused. fcourse_reveal already opens a part only after the server
-- has it in the student's passed parts, so nothing else changes. Run seed4_speak_keys_PRIVATE.sql after this.
alter table fcourse_reveal_keys drop constraint if exists fcourse_reveal_keys_part_check;
alter table fcourse_reveal_keys add constraint fcourse_reveal_keys_part_check
  check (part = any (array['listen','read','translation','script','write','lab','speak']));
