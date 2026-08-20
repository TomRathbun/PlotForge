create table if not exists sim_runs (
  id          text primary key,
  user_id     text not null,
  name        text not null,
  seed        int not null,
  duration_s  int not null,
  n_aircraft  int not null,
  n_radars    int not null,
  n_plots     int not null,
  n_clutter   int not null,
  config      jsonb not null,
  sample      jsonb not null,
  created_at  timestamptz not null default now()
);
create index if not exists sim_runs_user_id_idx on sim_runs (user_id);
