import { Test } from '@nestjs/testing';
import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql';
import { printSchema } from 'graphql';
import { EditorAccessResolver } from './resolvers/editor-access.resolver';
import { AuthResolver } from './resolvers/auth.resolver';
import { NotificationResolver } from './resolvers/notification.resolver';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';

describe('FP-69 GraphQL schema', () => {
  afterAll(() => {
    TypeMetadataStorage.clear();
  });

  it('builds the auth schema with editorial access and audit operations', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule],
    }).compile();
    const factory = moduleRef.get(GraphQLSchemaFactory);
    const schema = await factory.create(
      [EditorAccessResolver, AuthResolver, NotificationResolver],
      {
        skipCheck: false,
      },
    );
    const sdl = printSchema(schema);

    expect(sdl).toContain('myEditorAccess: UserEditorAccessType!');
    expect(sdl).toContain('userEditorAccess(userId: ID!): UserEditorAccessType!');
    expect(sdl).toContain('editorScopeAssign(input: AssignEditorScopeInput!): EditorScope!');
    expect(sdl).toContain('auditLogs(');
    expect(sdl).toContain('outcome: String');
    expect(sdl).toContain('enum EditorScopeKind');
    expect(sdl).toContain('type EditorScope {');
    expect(sdl).toContain('notificationPreferences: NotificationPreferencesType!');
    expect(sdl).toContain('myNotifications(');
    expect(sdl).toContain('markNotificationRead(id: ID!): Boolean!');
  });
});
