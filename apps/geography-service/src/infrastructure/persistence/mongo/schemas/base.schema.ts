/**
 * Base fields for all MongoDB read model schemas.
 * Usage: const YourSchema = new Schema({ ...baseSchemaFields, yourField: String });
 */
export const baseSchemaFields = {
  _id: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
};

export interface BaseReadModel {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}
