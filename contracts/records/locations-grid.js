// locations_grid.csv (spec 4.4). Grid columns are optional in milestone 1.
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/** Schema of locations_grid.csv. */
export const LOCATIONS_GRID = recordSchema('locations_grid.csv', 'timestamp_utc', [
  utcColumn('timestamp_utc'),
  idColumn('location_id', true),
  idColumn('parent_location_id'),
  enumColumn('location_type', ['room', 'bench', 'fridge', 'freezer', 'shelf', 'rack', 'box'], true),
  column('name', 'text', false),
  column('temperature_c', 'decimal', false, 'degrees Celsius'),
  column('grid_row', 'int', false),
  column('grid_col', 'int', false),
  column('grid_rows', 'int', false),
  column('grid_cols', 'int', false),
  column('notes', 'text', false),
]);
