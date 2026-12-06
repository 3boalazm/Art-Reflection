import * as migration_20261205_111414_baseline from './20261205_111414_baseline';
import * as migration_20261205_120000_infra_conventions from './20261205_120000_infra_conventions';
import * as migration_20261205_143118_add_jobs_queue from './20261205_143118_add_jobs_queue';
import * as migration_20261206_083853_catalog_commerce from './20261206_083853_catalog_commerce';
import * as migration_20261206_090000_catalog_commerce_constraints from './20261206_090000_catalog_commerce_constraints';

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
  {
    up: migration_20261205_143118_add_jobs_queue.up,
    down: migration_20261205_143118_add_jobs_queue.down,
    name: '20261205_143118_add_jobs_queue',
  },
  {
    up: migration_20261206_083853_catalog_commerce.up,
    down: migration_20261206_083853_catalog_commerce.down,
    name: '20261206_083853_catalog_commerce',
  },
  {
    up: migration_20261206_090000_catalog_commerce_constraints.up,
    down: migration_20261206_090000_catalog_commerce_constraints.down,
    name: '20261206_090000_catalog_commerce_constraints',
  },
];
