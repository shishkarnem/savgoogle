import type { CoreTables } from "./types/coreTables";
import type { SavTables } from "./types/savTables";
import type { SystemTables } from "./types/systemTables";

export type { Json } from "./types/jsonType";
export type {
  Tables,
  TablesInsert,
  TablesUpdate,
  Enums,
  CompositeTypes,
} from "./types/schemaHelpers";
export { Constants } from "./types/schemaHelpers";

export type Database = {
  public: {
    Tables: CoreTables & SavTables & SystemTables;
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
