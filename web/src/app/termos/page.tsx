import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Termos de uso — To Schedule" };

export default function TermsPage() {
  return (
    <LegalPage title="Termos de uso" updated="8 de novembro de 2026">
      <p>Estes termos valem para quem usa o To Schedule durante o <strong>período de testes</strong>. Ao criar uma conta, você concorda com eles.</p>
      <h2>1. O que é o To Schedule</h2>
      <p>Um sistema on-line de agenda e gestão para barbearias, salões, clínicas estéticas e outros negócios com hora marcada: agenda, clientes, caixa, comissões, relatórios e, no plano Pro, um controle financeiro pessoal para cada pessoa da equipe.</p>
      <h2>2. Versão de testes</h2>
      <ul>
        <li>O serviço está em teste e pode mudar, ficar fora do ar ou ter falhas. Não use como único registro de informações importantes.</li>
        <li>Os dados de teste podem ser apagados no fim desse período, com aviso prévio sempre que possível.</li>
        <li>Toda empresa nova recebe 30 dias do plano Pro grátis. Nada é cobrado durante os testes.</li>
      </ul>
      <h2>3. Sua conta</h2>
      <ul>
        <li>Você é responsável por manter sua senha em segredo. Recomendamos ligar a verificação em duas etapas.</li>
        <li>Quem cadastra uma empresa é o responsável por ela e por quem convida para a equipe.</li>
        <li>Não é permitido usar o sistema para enviar spam, cometer fraudes ou guardar conteúdo ilegal.</li>
      </ul>
      <h2>4. Dados dos clientes da empresa</h2>
      <p>A empresa que usa o To Schedule é a responsável (controladora, na LGPD) pelos dados dos clientes que cadastra. Nós tratamos esses dados apenas para prestar o serviço, como operadores. Veja a <a href="/privacidade" className="underline">Política de privacidade</a>.</p>
      <h2>5. Encerramento</h2>
      <p>Você pode parar de usar quando quiser. Podemos suspender contas que violem estes termos.</p>
      <h2>6. Contato</h2>
      <p>Dúvidas sobre estes termos: fale com a equipe To Schedule pelo mesmo canal em que recebeu o convite para testar.</p>
    </LegalPage>
  );
}
