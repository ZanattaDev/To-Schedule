import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Política de privacidade — To Schedule" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidade" updated="8 de novembro de 2026">
      <p>Explicamos aqui, em linguagem simples, quais dados o To Schedule guarda, por quê e quais são os seus direitos pela Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>Dados que guardamos</h2>
      <ul>
        <li><strong>Da sua conta:</strong> nome, e-mail, celular e senha (guardada só como código irreversível, nunca em texto).</li>
        <li><strong>Da empresa:</strong> nome, CPF/CNPJ, endereço, logo e configurações.</li>
        <li><strong>Dos clientes da empresa:</strong> o que a empresa cadastrar (nome, telefone, aniversário, histórico de atendimentos).</li>
        <li><strong>Minhas finanças:</strong> lançamentos pessoais de cada pessoa. Ficam ligados à pessoa, <strong>não à empresa</strong>: o dono não tem acesso.</li>
        <li><strong>Segurança:</strong> registro de acessos (data, aparelho e IP) para proteger sua conta.</li>
      </ul>
      <h2>Para que usamos</h2>
      <ul>
        <li>Fazer o sistema funcionar (agenda, caixa, relatórios).</li>
        <li>Proteger contas (bloqueio de tentativas, aviso de acessos, recuperação de senha).</li>
        <li>Não vendemos nem compartilhamos dados para publicidade.</li>
      </ul>
      <h2>Onde ficam e como protegemos</h2>
      <ul>
        <li>Servidores da Vercel e banco de dados Turso, com conexão criptografada (HTTPS).</li>
        <li>Segredos de verificação em duas etapas guardados com criptografia AES-256.</li>
        <li>Cada empresa só enxerga os próprios dados; cada pessoa da equipe vê apenas o que a permissão dela libera.</li>
      </ul>
      <h2>Seus direitos</h2>
      <ul>
        <li>Ver e corrigir seus dados a qualquer momento no próprio sistema.</li>
        <li>Pedir a exclusão: o dono da empresa pode apagar os dados de um cliente na ficha dele (os atendimentos ficam anônimos no faturamento).</li>
        <li>Clientes que não querem receber mensagens podem ser marcados assim; o sistema deixa de sugerir WhatsApp para eles.</li>
      </ul>
      <h2>Contato</h2>
      <p>Pedidos sobre seus dados: fale com a empresa onde você é atendido(a) ou com a equipe To Schedule pelo canal em que recebeu o convite para testar.</p>
    </LegalPage>
  );
}
