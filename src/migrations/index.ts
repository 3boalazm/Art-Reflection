import * as migration_20261205_111414_baseline from './20261205_111414_baseline';
import * as migration_20261205_120000_infra_conventions from './20261205_120000_infra_conventions';

export const migrations = [
  {
    up: migration_20261205_111414_baseline.up,
    down: migration_20261205_111414_baseline.down,
    name: '20261205_111414_baseline',
  },
  {
    up: migration_20261205_120000_infra_conventions.up,
    down: migration_20261205_120000_infra_conventions.down,
    name: '20261205_120000_infra_conventions',
  },
];
