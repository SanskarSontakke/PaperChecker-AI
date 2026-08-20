// Shared test helpers for mocking the Supabase JS client's chainable query
// builder (`.from().select().eq().single()` etc.) and storage API, used
// across the service specs in this directory. The real client's builder is
// "thenable" at every step (you can `await` it with or without a terminal
// `.single()`), so the mock mirrors that: every chain method returns the same
// object, and the object itself resolves to the configured result.

export interface QueryResult<T = unknown> {
    data: T | null;
    error: { message: string; code?: string } | null;
    count?: number | null;
}

export function mockQueryBuilder<T = unknown>(result: QueryResult<T>) {
    const builder: Record<string, unknown> = {
        select: jasmine.createSpy('select').and.callFake(() => builder),
        insert: jasmine.createSpy('insert').and.callFake(() => builder),
        update: jasmine.createSpy('update').and.callFake(() => builder),
        upsert: jasmine.createSpy('upsert').and.callFake(() => builder),
        delete: jasmine.createSpy('delete').and.callFake(() => builder),
        eq: jasmine.createSpy('eq').and.callFake(() => builder),
        order: jasmine.createSpy('order').and.callFake(() => builder),
        single: jasmine.createSpy('single').and.callFake(() => Promise.resolve(result)),
        then: (resolve: (value: QueryResult<T>) => void) => resolve(result),
    };
    return builder;
}

export function mockStorageBucket(overrides: {
    uploadError?: { message: string } | null;
} = {}) {
    return {
        upload: jasmine.createSpy('upload').and.resolveTo({ error: overrides.uploadError ?? null }),
        download: jasmine.createSpy('download').and.resolveTo({ data: null, error: null }),
        getPublicUrl: jasmine.createSpy('getPublicUrl').and.returnValue({ data: { publicUrl: 'https://example.test/unused' } }),
    };
}

/** Builds a minimal SupabaseService-shaped stub. `fromImpl` receives the table name
 *  for each `.from(table)` call so a single test can return different builders
 *  per table/call (e.g. a duplicate-check SELECT followed by an INSERT). */
export function mockSupabaseService(options: {
    fromImpl: (table: string, callIndex: number) => Record<string, unknown>;
    userId?: string;
    invokeResult?: { data: unknown; error: { message: string } | null };
}) {
    let callIndex = 0;
    const storage = { from: jasmine.createSpy('storageFrom').and.returnValue(mockStorageBucket()) };
    const functions = {
        invoke: jasmine.createSpy('invoke').and.resolveTo(options.invokeResult ?? { data: { success: true }, error: null }),
    };

    return {
        client: {
            from: jasmine.createSpy('from').and.callFake((table: string) => options.fromImpl(table, callIndex++)),
            storage,
            functions,
            channel: jasmine.createSpy('channel').and.callFake(() => {
                const channelMock: Record<string, unknown> = {
                    on: jasmine.createSpy('on').and.callFake(() => channelMock),
                    subscribe: jasmine.createSpy('subscribe').and.callFake(() => channelMock),
                };
                return channelMock;
            }),
            removeChannel: jasmine.createSpy('removeChannel'),
        },
        user: () => (options.userId ? { id: options.userId } : null),
    };
}
