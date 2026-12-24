/**
 * KAPITAL — Testes de integração da camada de demonstração.
 * Executa os fluxos financeiros completos com armazenamento em memória.
 */
import assert from 'node:assert/strict';
import { DemoStore, DEMO_ADMIN_PASSWORD, DEMO_ADMIN_PHONE } from '../src/services/demo/store';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

const passed: string[] = [];
async function test(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed.push(name);
  console.log(`  ✓ ${name}`);
}

function pdf(bytes: number[], name = 'comprovativo.pdf') {
  return new File([new Uint8Array(bytes)], name, { type: 'application/pdf' });
}

async function main() {
  const store = new DemoStore(new MemoryStorage());

  console.log('\nKAPITAL — testes de fluxo\n');

  // --- Autenticação e referências ---
  const adminSession = await store.signIn(DEMO_ADMIN_PHONE, DEMO_ADMIN_PASSWORD, true);
  assert.equal(adminSession.user.role, 'admin');

  const alice = await store.signUp({
    fullName: 'Alice dos Santos',
    phone: '923111222',
    password: 'Senha@123',
    referralCode: 'KAPITAL1',
  });
  assert.equal(alice.role, 'user');
  assert.notEqual(alice.referralCode, 'KAPITAL1');
  assert.equal(alice.referredBy, 'demo-admin');

  await test('Registo com código de referência e associação à equipa', () => {});

  await test('Impede telefone duplicado', async () => {
    await assert.rejects(
      store.signUp({ fullName: 'Outra Pessoa', phone: '923111222', password: 'Senha@123' }),
      /Já existe uma conta/,
    );
  });

  await test('Rejeita código de referência inexistente', async () => {
    await assert.rejects(
      store.signUp({ fullName: 'Carlos Teste', phone: '924000111', password: 'Senha@123', referralCode: 'NAOEXISTE' }),
      /Código de referência não encontrado/,
    );
  });

  await test('Login com palavra-passe incorrecta e bloqueio temporário', async () => {
    const bob = await store.signUp({ fullName: 'Bob Lima', phone: '924000222', password: 'Senha@123' });
    for (let i = 0; i < 5; i += 1) {
      await assert.rejects(store.signIn(bob.phone, 'Errada@999', false), /incorrectos/);
    }
    await assert.rejects(store.signIn(bob.phone, 'Senha@123', false), /temporariamente bloqueada/);
  });

  // --- Depósitos ---
  const dep = await store.createDeposit(alice.id, {
    amount: 10_000,
    method: 'multicaixa',
    reference: 'REF123',
    receiptFile: pdf([1, 2, 3, 4, 5]),
  });
  assert.equal(dep.status, 'pending');
  assert.equal((await store.getWallet(alice.id)).available, 0);

  await test('Pedido de depósito pendente não altera o saldo', () => {});

  await test('Impede comprovativo duplicado', async () => {
    await assert.rejects(
      store.createDeposit(alice.id, {
        amount: 5_000,
        method: 'multicaixa',
        reference: 'DUP',
        receiptFile: pdf([1, 2, 3, 4, 5], 'duplicado.pdf'),
      }),
      /já foi utilizado/,
    );
  });

  await test('Aprovação administrativa credita o saldo', async () => {
    await store.approveDeposit(dep.id, adminSession.user.id);
    const wallet = await store.getWallet(alice.id);
    assert.equal(wallet.available, 10_000);
    assert.equal(wallet.totalDeposited, 10_000);
  });

  await test('Impede aprovação dupla de depósito', async () => {
    await assert.rejects(store.approveDeposit(dep.id, adminSession.user.id), /já foi analisado/);
  });

  const dep2 = await store.createDeposit(alice.id, {
    amount: 5_000,
    method: 'paypay',
    reference: 'PP-1',
    receiptFile: pdf([9, 9, 9], 'paypay.pdf'),
  });

  await test('Utilizador comum não pode aprovar depósitos', async () => {
    await assert.rejects(store.approveDeposit(dep2.id, alice.id), /permissão administrativa/);
  });

  await test('Rejeição de depósito não credita saldo', async () => {
    await store.rejectDeposit(dep2.id, adminSession.user.id, 'Comprovativo ilegível');
    const wallet = await store.getWallet(alice.id);
    assert.equal(wallet.available, 10_000);
    const deposits = await store.listDeposits(alice.id, 1, 20);
    const rejected = deposits.items.find((d) => d.id === dep2.id);
    assert.equal(rejected?.status, 'rejected');
    assert.match(rejected?.rejectionReason ?? '', /ilegível/);
  });

  // --- Comprovativo em imagem (data URL) ---
  (globalThis as any).FileReader = class {
    result: string | null = null;
    onload: ((e: any) => void) | null = null;
    readAsDataURL(file: Blob) {
      file.arrayBuffer().then((buffer) => {
        this.result = `data:${file.type};base64,${Buffer.from(buffer).toString('base64')}`;
        this.onload?.({ target: this });
      });
    }
  };

  await test('Comprovativo em imagem gera pré-visualização privada', async () => {
    const image = new File([new Uint8Array([137, 80, 78, 71])], 'foto.png', { type: 'image/png' });
    const deposit = await store.createDeposit(alice.id, {
      amount: 2_000,
      method: 'multicaixa',
      reference: 'IMG',
      receiptFile: image,
    });
    assert.ok(deposit.receiptDataUrl?.startsWith('data:image/png;base64,'));
    const receipt = await store.getDepositReceipt(deposit.id, alice.id);
    assert.ok(receipt.receiptDataUrl);
    await assert.rejects(store.getDepositReceipt(deposit.id, 'outra-pessoa'), /permissão/);
  });

  // --- Levantamentos ---
  const wd = await store.requestWithdrawal(alice.id, {
    amount: 3_000,
    method: 'multicaixa',
    destination: '923111222',
  });
  assert.equal(wd.status, 'pending');
  let wallet = await store.getWallet(alice.id);
  assert.equal(wallet.available, 7_000);
  assert.equal(wallet.pendingWithdrawal, 3_000);

  await test('Levantamento reserva o valor do saldo disponível', () => {});

  await test('Impede levantamento duplicado pendente', async () => {
    await assert.rejects(
      store.requestWithdrawal(alice.id, { amount: 3_000, method: 'multicaixa', destination: '923111222' }),
      /idêntico/,
    );
  });

  await test('Impede levantamento acima do saldo', async () => {
    await assert.rejects(
      store.requestWithdrawal(alice.id, { amount: 999_000, method: 'multicaixa', destination: '923111222' }),
      /insuficiente/,
    );
  });

  await test('Rejeição devolve o valor ao saldo', async () => {
    await store.rejectWithdrawal(wd.id, adminSession.user.id, 'Dados incorrectos');
    wallet = await store.getWallet(alice.id);
    assert.equal(wallet.available, 10_000);
    assert.equal(wallet.pendingWithdrawal, 0);
  });

  const wd2 = await store.requestWithdrawal(alice.id, {
    amount: 2_000,
    method: 'paypay',
    destination: '923111222',
  });

  await test('Aprovação passa para processamento sem devolver saldo', async () => {
    await store.approveWithdrawal(wd2.id, adminSession.user.id);
    wallet = await store.getWallet(alice.id);
    assert.equal(wallet.available, 8_000);
    assert.equal(wallet.pendingWithdrawal, 2_000);
  });

  await test('Marcar como pago fecha o ciclo financeiro', async () => {
    await store.markWithdrawalPaid(wd2.id, adminSession.user.id);
    wallet = await store.getWallet(alice.id);
    assert.equal(wallet.pendingWithdrawal, 0);
    assert.equal(wallet.totalWithdrawn, 2_000);
    assert.equal(wallet.available, 8_000);
  });

  await test('Impede marcar como pago duas vezes', async () => {
    await assert.rejects(store.markWithdrawalPaid(wd2.id, adminSession.user.id), /em processamento/);
  });

  // --- Planos ---
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const plan = await store.createPlan(adminSession.user.id, {
    name: 'Plano Teste',
    entryAmount: 5_000,
    durationDays: null,
    terms: '',
    expectedReturnPct: null,
    startDate: null,
    endDate: null,
    status: 'draft',
  });

  await test('Plano incompleto não pode ser activado', async () => {
    await assert.rejects(store.setPlanStatus(adminSession.user.id, plan.id, 'active'), /duração/);
  });

  await test('Plano completo é activado e permite investimento', async () => {
    await store.updatePlan(adminSession.user.id, plan.id, {
      durationDays: 30,
      terms: 'Condições de teste. Nenhum rendimento garantido.',
      startDate: today,
      endDate: in30,
    });
    await store.setPlanStatus(adminSession.user.id, plan.id, 'active');
    const inv = await store.invest(alice.id, plan.id);
    wallet = await store.getWallet(alice.id);
    assert.equal(wallet.invested, 5_000);
    assert.equal(wallet.available, 3_000);
    assert.equal(inv.status, 'active');
  });

  await test('Impede investimento duplicado no mesmo plano', async () => {
    await assert.rejects(store.invest(alice.id, plan.id), /já existe um investimento activo/i);
  });

  await test('Conclusão devolve capital e credita rendimento definido', async () => {
    const inv = (await store.listInvestments(alice.id))[0];
    await store.completeInvestment(inv.id, adminSession.user.id, 500);
    wallet = await store.getWallet(alice.id);
    assert.equal(wallet.invested, 0);
    assert.equal(wallet.available, 8_500);
    assert.equal(wallet.totalEarned, 500);
  });

  // --- Equipa ---
  await test('Estatísticas da equipa reflectem o convite', async () => {
    const team = await store.team(adminSession.user.id);
    assert.equal(team.stats.totalMembers, 1);
    assert.equal(team.members[0].fullName, 'Alice dos Santos');
    assert.ok(team.link.includes(adminSession.user.referralCode));
  });

  // --- Administração ---
  await test('Bloqueio impede autenticação e operações', async () => {
    await store.adminSetUserStatus(adminSession.user.id, alice.id, 'blocked');
    await assert.rejects(store.signIn(alice.phone, 'Senha@123', false), /bloqueada/);
    await assert.rejects(
      store.createDeposit(alice.id, {
        amount: 1_000,
        method: 'multicaixa',
        reference: 'BLOQ',
        receiptFile: pdf([7, 7, 7], 'bloq.pdf'),
      }),
      /bloqueada/,
    );
    await store.adminSetUserStatus(adminSession.user.id, alice.id, 'active');
  });

  await test('Administrador não bloqueia a própria conta', async () => {
    await assert.rejects(store.adminSetUserStatus(adminSession.user.id, adminSession.user.id, 'blocked'), /própria conta/);
  });

  await test('Reposição de palavra-passe pela administração', async () => {
    await store.adminResetPassword(alice.id, 'Nova@2026');
    const session = await store.signIn(alice.phone, 'Nova@2026', false);
    assert.equal(session.user.id, alice.id);
    await assert.rejects(store.signIn(alice.phone, 'Senha@123', false), /incorrectos/);
  });

  await test('Listagem e pesquisa administrativa', async () => {
    const all = await store.adminListUsers('', 1, 20);
    assert.ok(all.total >= 2);
    const found = await store.adminListUsers('alice', 1, 20);
    assert.equal(found.items.length, 1);
    assert.equal(found.items[0].phone, '923111222');
  });

  await test('Estatísticas administrativas calculadas a partir dos dados', async () => {
    const stats = await store.adminStats();
    assert.equal(stats.totalUsers, 2);
    assert.equal(stats.approvedDeposits, 1);
    assert.equal(stats.pendingDeposits, 1);
    assert.equal(stats.paidWithdrawalsAmount, 2_000);
    assert.equal(stats.totalInvested, 0);
  });

  await test('Auditoria regista operações financeiras', async () => {
    const logs = await store.listLogs(1, 100);
    const actions = logs.items.map((l) => l.action);
    assert.ok(actions.includes('DEPOSIT_APPROVED'));
    assert.ok(actions.includes('WITHDRAWAL_PAID'));
    assert.ok(actions.includes('INVESTMENT_COMPLETED'));
  });

  await test('Sessão expira após termina sessão', async () => {
    const s = await store.signIn(alice.phone, 'Nova@2026', false);
    await store.signOut(s.token);
    assert.equal(await store.sessionUser(s.token), null);
  });

  console.log(`\n${passed.length} testes concluídos com sucesso.\n`);
}

main().catch((error) => {
  console.error('\n✗ FALHA:', error);
  process.exit(1);
});
