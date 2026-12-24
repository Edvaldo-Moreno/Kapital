/**
 * KAPITAL — Testes end-to-end com Playwright (modo demonstração).
 * Um único contexto de browser é usado para administração e utilizador,
 * tal como numa sessão real de navegação.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

mkdirSync('scripts/shots', { recursive: true });

const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const errors = [];

function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`);
  });
}

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64',
);

const today = new Date().toISOString().slice(0, 10);
const in10 = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

const browser = await chromium.launch();
console.log('\nKAPITAL — testes E2E\n');

async function login(page, phone, password) {
  await page.goto(`${BASE}/entrar`, { waitUntil: 'networkidle' });
  await page.getByLabel('Número de telefone').fill(phone);
  await page.getByLabel('Palavra-passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: /Entrar na KAPITAL/ }).click();
}

async function logout(page) {
  await page.evaluate(() => {
    localStorage.removeItem('kapital.demo.session');
    sessionStorage.removeItem('kapital.demo.session');
  });
  await page.goto(`${BASE}/entrar`, { waitUntil: 'networkidle' });
}

try {
  // Página inicial + protecção de rota
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    watch(page, 'landing');
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const heading = page.getByRole('heading').first();
    await heading.waitFor();
    assert.match(await heading.innerText(), /O seu capital/i);
    await page.screenshot({ path: 'scripts/shots/landing.png' });
    await page.goto(`${BASE}/app`);
    await page.waitForURL('**/entrar');
    console.log('  ✓ Página inicial renderiza e rota privada redireciona para login');
    await ctx.close();
  }

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  watch(page, 'main');

  // Administração: login, plano
  await login(page, '900000000', 'Kapital@2026');
  await page.waitForURL('**/admin');
  await page.getByText('Painel de controlo').first().waitFor();
  await page.screenshot({ path: 'scripts/shots/admin-dashboard.png' });
  console.log('  ✓ Login administrativo e painel carregado');

  await page.goto(`${BASE}/admin/planos`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Novo plano/ }).click({ force: true });
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(400);
  await page.getByLabel('Nome do plano').fill('Plano E2E');
  await page.getByLabel('Valor de entrada (Kz)').fill('5000');
  await page.waitForTimeout(250);
  await page.getByLabel('Duração (dias)').fill('10');
  await page.getByLabel('Estado').selectOption('active');
  await page.getByLabel('Data de início').fill(today);
  await page.getByLabel('Data de término').fill(in10);
  await page.getByLabel('Condições').fill('Condições de teste. Nenhum rendimento é garantido.');
  await page.getByRole('button', { name: 'Criar plano' }).click({ force: true });
  await page.getByText('Plano criado.').first().waitFor();
  console.log('  ✓ Plano criado e activado pelo administrador');

  await logout(page);

  // Registo
  await page.goto(`${BASE}/registar`, { waitUntil: 'networkidle' });
  await page.getByLabel('Nome completo').fill('Eva Utilizador');
  await page.getByLabel('Número de telefone').fill('933000111');
  await page.getByLabel('Palavra-passe', { exact: true }).fill('Teste@123');
  await page.getByLabel('Confirmar palavra-passe').fill('Teste@123');
  await page.getByLabel('Código de referência (opcional)').fill('KAPITAL1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Criar conta KAPITAL/ }).click();
  await page.waitForURL('**/app');
  await page.getByRole('heading', { name: 'Eva', exact: true }).waitFor();
  console.log('  ✓ Registo com referência e dashboard personalizado');

  // Depósito
  await page.getByRole('link', { name: 'Depositar' }).first().click();
  await page.waitForURL('**/app/depositos/novo');
  await page.getByLabel('Valor do depósito').waitFor();
  await page.getByLabel('Valor do depósito').fill('10000');
  await page.getByLabel('Método de pagamento').selectOption('multicaixa');
  await page.waitForTimeout(400);
  await page.locator('#reference').scrollIntoViewIfNeeded();
  await page.locator('#reference').fill('E2E-REF-1');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'comprovativo.png',
    mimeType: 'image/png',
    buffer: png,
  });
  await page.getByRole('button', { name: /Enviar pedido de depósito/ }).click();
  await page.waitForURL('**/app/depositos');
  await page.getByText('Pendente').first().waitFor();
  await page.getByText('10 000 Kz').first().waitFor();
  await page.screenshot({ path: 'scripts/shots/deposits-pending.png' });
  console.log('  ✓ Depósito criado com comprovativo e estado pendente');

  await logout(page);

  // Aprovação do depósito
  await login(page, '900000000', 'Kapital@2026');
  await page.waitForURL('**/admin');
  await page.goto(`${BASE}/admin/depositos`, { waitUntil: 'networkidle' });
  const pendingDeposit = page.locator('div.card').filter({ hasText: 'Eva Utilizador' }).first();
  await pendingDeposit.waitFor();
  await pendingDeposit.getByRole('button', { name: 'Aprovar' }).click({ force: true });
  await page.getByRole('button', { name: /Aprovar e creditar/ }).click({ force: true });
  await page.getByText('Depósito aprovado.').first().waitFor();
  console.log('  ✓ Depósito aprovado pelo administrador');

  await logout(page);

  // Saldo e levantamento
  await login(page, '933000111', 'Teste@123');
  await page.waitForURL('**/app');
  await page.getByText('10 000 Kz').first().waitFor();
  await page.screenshot({ path: 'scripts/shots/dashboard.png' });
  console.log('  ✓ Saldo do utilizador reflecte o depósito aprovado');

  await page.goto(`${BASE}/app/levantamentos`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Solicitar levantamento/ }).click({ force: true });
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(300);
  await page.getByLabel('Valor do levantamento').fill('2000');
  await page.getByLabel('Número de telefone de destino').fill('933000111');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirmar pedido' }).click({ force: true });
  await page.getByText('Levantamento solicitado.').first().waitFor();
  await page.getByText('2 000 Kz').first().waitFor();
  await page.screenshot({ path: 'scripts/shots/withdrawals-pending.png' });
  console.log('  ✓ Levantamento solicitado e saldo reservado');

  await logout(page);

  // Aprovação e pagamento do levantamento
  await login(page, '900000000', 'Kapital@2026');
  await page.waitForURL('**/admin');
  await page.goto(`${BASE}/admin/levantamentos`, { waitUntil: 'networkidle' });
  const pendingWd = page.locator('div.card').filter({ hasText: 'Eva Utilizador' }).first();
  await pendingWd.waitFor();
  await pendingWd.getByRole('button', { name: 'Aprovar' }).click({ force: true });
  await page.getByRole('button', { name: 'Aprovar pedido' }).click({ force: true });
  await page.getByText('Levantamento aprovado.').first().waitFor();
  await page.getByRole('button', { name: 'Em processamento' }).click();
  await page.getByRole('button', { name: /Marcar como pago/ }).first().click({ force: true });
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como pago' }).click({ force: true });
  await page.getByText('Levantamento marcado como pago.').first().waitFor();
  console.log('  ✓ Levantamento aprovado e marcado como pago');

  await logout(page);

  // Verificação do utilizador + investimento
  await login(page, '933000111', 'Teste@123');
  await page.waitForURL('**/app');
  await page.goto(`${BASE}/app/levantamentos`, { waitUntil: 'networkidle' });
  await page.getByText('Pago').first().waitFor();
  await page.getByText('8 000 Kz').first().waitFor();
  console.log('  ✓ Estado pago visível para o utilizador');

  await page.goto(`${BASE}/app/investir`, { waitUntil: 'networkidle' });
  const planCard = page.locator('div.card').filter({ hasText: 'Plano E2E' }).first();
  await planCard.waitFor();
  await planCard.getByRole('button', { name: 'Investir' }).click({ force: true });
  await page.getByRole('button', { name: 'Confirmar investimento' }).click({ force: true });
  await page.getByText('Investimento criado.').first().waitFor();
  await page.getByText('As minhas participações').waitFor();
  await page.screenshot({ path: 'scripts/shots/investments.png' });
  console.log('  ✓ Investimento criado a partir do saldo');

  await page.goto(`${BASE}/app/equipa`, { waitUntil: 'networkidle' });
  await page.getByText('Ainda não convidou ninguém').waitFor();
  await page.goto(`${BASE}/app/historico`, { waitUntil: 'networkidle' });
  await page.getByText('Histórico').first().waitFor();
  console.log('  ✓ Páginas de equipa e histórico carregam com estados');

  // Telemóvel
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const mobile = await mobileCtx.newPage();
  watch(mobile, 'mobile');
  await login(mobile, '900000000', 'Kapital@2026');
  await mobile.waitForURL('**/admin');
  await mobile.goto(`${BASE}/app`, { waitUntil: 'networkidle' });
  await mobile.locator('nav.fixed').waitFor();
  const overflow = await mobile.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  assert.ok(overflow <= 1, `overflow horizontal: ${overflow}px`);
  await mobile.screenshot({ path: 'scripts/shots/mobile-dashboard.png' });
  console.log('  ✓ Layout móvel com navegação inferior e sem overflow horizontal');

  if (errors.length) {
    console.error('\nErros de consola registados:');
    errors.forEach((e) => console.error(' -', e));
  }
  assert.equal(errors.length, 0, 'Foram registados erros de consola.');

  console.log('\nTestes E2E concluídos com sucesso.\n');
} finally {
  await browser.close();
}
