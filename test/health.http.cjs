const assert = require('node:assert/strict');
const { test } = require('node:test');

test('health responde no prefixo da API sem autenticação', { timeout: 10000 }, async () => {
  require('reflect-metadata');
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../dist/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');

  try {
    await app.listen(0, '127.0.0.1');
    const baseUrl = await app.getUrl();
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^application\/json\b/);
    assert.deepEqual(await response.json(), { status: 'ok' });

    const unprefixed = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(unprefixed.status, 404);
    await unprefixed.text();
  } finally {
    await app.close();
  }
});
