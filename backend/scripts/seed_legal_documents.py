"""
Seeder de Documentos Legais — Termos de Uso e Política de Privacidade (PT-BR, LGPD)

⚠️  AVISO LEGAL IMPORTANTE — LEIA ANTES DE USAR EM PRODUÇÃO  ⚠️
Os textos abaixo são modelos técnicos elaborados para fins de desenvolvimento e demonstração.
Eles NÃO substituem assessoria jurídica especializada. Antes de publicar qualquer versão
em produção, o conteúdo DEVE ser revisado e aprovado por advogado ou equipe jurídica
habilitada, em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018)
e demais legislações aplicáveis ao seu negócio.

Placeholders que devem ser substituídos:
  [NOME DA EMPRESA]     — razão social ou nome fantasia da sua empresa
  [CNPJ]                — CNPJ da empresa controladora
  [ENDEREÇO COMPLETO]   — endereço físico da sede
  [EMAIL DO DPO]        — e-mail do Encarregado de Proteção de Dados (DPO)
  [SITE]                — URL do site ou plataforma
  [DATA DE VIGÊNCIA]    — data a partir da qual o documento entra em vigor
"""

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models.legal import LegalDocument, STATUS_PUBLISHED, DOCUMENT_KEY_TERMS, DOCUMENT_KEY_PRIVACY

TERMS_VERSION = "1.0"
PRIVACY_VERSION = "1.0"

TERMS_CONTENT = """# Termos de Uso

**Versão:** {version}  
**Vigência:** [DATA DE VIGÊNCIA]

---

⚠️ **AVISO:** Este documento é um modelo técnico para fins de desenvolvimento.
Deve ser revisado por assessoria jurídica antes de uso em produção.

---

## 1. Aceitação dos Termos

Ao acessar ou utilizar a plataforma **[NOME DA EMPRESA]** ("Plataforma"), disponível em [SITE], você ("Usuário") concorda com os presentes Termos de Uso ("Termos"). Caso não concorde com qualquer disposição, não utilize a Plataforma.

O uso da Plataforma por menores de 18 anos está condicionado ao consentimento expresso dos pais ou responsáveis legais.

---

## 2. Descrição do Serviço

A Plataforma oferece ferramentas de gestão de tarefas, projetos e fluxos de trabalho em ambiente SaaS (*Software as a Service*), possibilitando a colaboração de equipes e o acompanhamento de atividades em tempo real.

---

## 3. Cadastro e Conta de Usuário

3.1. Para utilizar a Plataforma, o Usuário deve criar uma conta fornecendo informações verídicas, completas e atualizadas.

3.2. O Usuário é responsável pela guarda e confidencialidade de suas credenciais de acesso. Qualquer uso não autorizado deve ser comunicado imediatamente ao suporte.

3.3. A [NOME DA EMPRESA] reserva-se o direito de suspender ou encerrar contas que violem estes Termos.

---

## 4. Uso Permitido

O Usuário compromete-se a utilizar a Plataforma exclusivamente para finalidades lícitas e de acordo com estes Termos. São expressamente proibidos:

- Acesso não autorizado a sistemas, redes ou dados de terceiros;
- Distribuição de malware, vírus ou qualquer código malicioso;
- Uso da Plataforma para atividades ilegais, fraudulentas ou prejudiciais;
- Engenharia reversa, descompilação ou tentativas de extrair o código-fonte;
- Revenda ou sublicenciamento da Plataforma sem autorização prévia e escrita.

---

## 5. Planos, Pagamentos e Cancelamento

5.1. A Plataforma pode oferecer planos gratuitos e pagos. Os preços, funcionalidades e condições de cada plano estão descritos na página de preços ([SITE]/precos).

5.2. O faturamento é realizado de acordo com o ciclo contratado (mensal ou anual). Em caso de atraso no pagamento, a [NOME DA EMPRESA] poderá suspender o acesso até a regularização.

5.3. O cancelamento pode ser realizado a qualquer momento pelo painel da conta. Não são realizados reembolsos proporcionais de períodos não utilizados, exceto quando exigido por lei.

---

## 6. Propriedade Intelectual

6.1. A Plataforma e todo o seu conteúdo — incluindo, mas não se limitando a, código-fonte, design, marcas e logotipos — são de propriedade exclusiva da [NOME DA EMPRESA] ou de seus licenciadores, protegidos pela legislação de propriedade intelectual aplicável.

6.2. O Usuário retém a propriedade de todos os dados e conteúdos inseridos na Plataforma ("Dados do Usuário"), concedendo à [NOME DA EMPRESA] licença limitada e não exclusiva para armazenar, processar e exibir tais dados exclusivamente para prestação do serviço.

---

## 7. Privacidade e Proteção de Dados

O tratamento de dados pessoais dos Usuários é regulado pela nossa Política de Privacidade, disponível em [SITE]/privacidade, em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018).

---

## 8. Disponibilidade e Limitação de Responsabilidade

8.1. A [NOME DA EMPRESA] envida esforços razoáveis para manter a Plataforma disponível, mas não garante disponibilidade ininterrupta ou isenta de erros.

8.2. Em nenhuma hipótese a [NOME DA EMPRESA] será responsável por danos indiretos, incidentais, especiais ou consequentes decorrentes do uso ou impossibilidade de uso da Plataforma, até o limite permitido pela legislação aplicável.

---

## 9. Alterações nos Termos

A [NOME DA EMPRESA] pode atualizar estes Termos a qualquer momento. Alterações relevantes serão comunicadas com antecedência mínima de 30 dias por meio de aviso na Plataforma ou por e-mail. O uso contínuo da Plataforma após o prazo de comunicação implica aceitação das alterações.

---

## 10. Rescisão

Qualquer das partes pode encerrar a relação contratual a qualquer momento, sujeito às condições de pagamento vigentes. Após o encerramento, os Dados do Usuário serão eliminados conforme descrito na Política de Privacidade.

---

## 11. Lei Aplicável e Foro

Estes Termos são regidos pela legislação brasileira. As partes elegem o foro da comarca de [CIDADE/ESTADO] para dirimir eventuais controvérsias, com renúncia a qualquer outro, por mais privilegiado que seja.

---

## 12. Contato

Para dúvidas sobre estes Termos, entre em contato:

- **E-mail:** [EMAIL DO DPO]
- **Endereço:** [ENDEREÇO COMPLETO]

---

*[NOME DA EMPRESA] — CNPJ: [CNPJ]*
""".strip()

PRIVACY_CONTENT = """# Política de Privacidade

**Versão:** {version}  
**Vigência:** [DATA DE VIGÊNCIA]

---

⚠️ **AVISO:** Este documento é um modelo técnico para fins de desenvolvimento.
Deve ser revisado por assessoria jurídica antes de uso em produção.

---

## 1. Identificação do Controlador

**[NOME DA EMPRESA]**, inscrita no CNPJ sob nº [CNPJ], com sede em [ENDEREÇO COMPLETO] ("Controlador"), é responsável pelo tratamento dos dados pessoais dos usuários da Plataforma, nos termos da Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018).

**Encarregado de Proteção de Dados (DPO):** [EMAIL DO DPO]

---

## 2. Dados Coletados

Coletamos os seguintes dados pessoais:

| Categoria | Exemplos | Finalidade |
|-----------|----------|------------|
| Identificação | Nome, e-mail, CPF (opcional) | Cadastro e autenticação |
| Acesso | Endereço IP, User-Agent | Segurança e auditoria |
| Uso | Ações na plataforma, logs de acesso | Melhoria do serviço |
| Comunicação | Preferências de notificação | Envio de alertas e atualizações |
| Financeiro | Dados de faturamento (via Stripe) | Processamento de pagamentos |

Não coletamos dados sensíveis (saúde, biometria, orientação religiosa ou política) de forma intencional.

---

## 3. Bases Legais de Tratamento

O tratamento dos seus dados pessoais é realizado com base nas seguintes hipóteses legais (art. 7º da LGPD):

- **Execução de contrato** — para prestar os serviços contratados;
- **Obrigação legal** — para cumprir exigências regulatórias e fiscais;
- **Legítimo interesse** — para segurança da plataforma, prevenção a fraudes e melhoria contínua do serviço;
- **Consentimento** — para o uso de cookies analíticos e comunicações de marketing (pode ser revogado a qualquer momento).

---

## 4. Uso dos Dados

Seus dados pessoais são utilizados para:

- Autenticação e gerenciamento de conta;
- Prestação e melhoria dos serviços contratados;
- Comunicação de atualizações, alertas e notificações de segurança;
- Cumprimento de obrigações legais e regulatórias;
- Prevenção de fraudes e garantia da segurança da plataforma;
- Análise de desempenho e uso do sistema (apenas com seu consentimento).

---

## 5. Cookies e Tecnologias de Rastreamento

Utilizamos cookies e tecnologias similares para funcionamento da plataforma e, com seu consentimento explícito, para análise de uso (ex.: Google Analytics, Microsoft Clarity).

Você pode gerenciar suas preferências de cookies a qualquer momento por meio do botão de preferências disponível na plataforma. Para mais detalhes, consulte nossa política de cookies integrada ao sistema de consentimento.

---

## 6. Compartilhamento de Dados

Não vendemos nem alugamos seus dados pessoais. Podemos compartilhá-los com:

- **Processadores de pagamento** (Stripe Inc.) para processamento seguro de transações;
- **Provedores de infraestrutura em nuvem** para hospedagem e armazenamento dos dados;
- **Autoridades competentes** quando exigido por lei, decisão judicial ou regulatória;
- **Adquirentes** em caso de fusão, aquisição ou reestruturação societária, mediante comunicação prévia.

Todos os parceiros são contratualmente obrigados a manter a confidencialidade e tratar os dados apenas conforme nossas instruções.

---

## 7. Transferência Internacional de Dados

Alguns de nossos prestadores de serviços podem estar localizados fora do Brasil. Nesses casos, adotamos medidas contratuais adequadas (cláusulas padrão, certificações de privacidade) para garantir nível de proteção equivalente ao exigido pela LGPD.

---

## 8. Retenção de Dados

| Categoria | Período de Retenção |
|-----------|---------------------|
| Dados de conta ativa | Durante a vigência do contrato |
| Dados de conta encerrada | 5 anos após o encerramento (obrigação legal) |
| Logs de acesso | 6 meses (Marco Civil da Internet) |
| Dados fiscais e financeiros | 5 anos (legislação tributária) |

Após os prazos acima, os dados serão eliminados de forma segura ou anonimizados.

---

## 9. Segurança dos Dados

Adotamos medidas técnicas e organizacionais para proteger seus dados, incluindo:

- Criptografia de dados em trânsito (TLS/HTTPS) e em repouso;
- Controle de acesso baseado em papéis (RBAC);
- Autenticação em dois fatores (2FA) disponível para todos os usuários;
- Monitoramento e auditoria de acessos;
- Backups regulares com procedimentos de recuperação testados.

Em caso de incidente de segurança que possa afetar seus dados, notificaremos a Autoridade Nacional de Proteção de Dados (ANPD) e os titulares afetados nos prazos legais.

---

## 10. Seus Direitos como Titular (LGPD, art. 18)

Você tem os seguintes direitos em relação aos seus dados pessoais:

| Direito | Como exercer |
|---------|--------------|
| **Confirmação e acesso** | Solicite a qualquer momento via e-mail ao DPO |
| **Correção** | Atualize seus dados no painel de conta ou solicite ao DPO |
| **Eliminação** | Solicite exclusão da conta e dados via e-mail ao DPO |
| **Portabilidade** | Solicite exportação dos seus dados via e-mail ao DPO |
| **Revogação de consentimento** | Gerencie cookies pelo painel ou solicite ao DPO |
| **Oposição** | Solicite a cessação do tratamento via e-mail ao DPO |
| **Informação sobre compartilhamento** | Solicite lista de parceiros via e-mail ao DPO |

Para exercer seus direitos, entre em contato com o DPO: **[EMAIL DO DPO]**

Responderemos no prazo de 15 dias úteis, podendo ser prorrogado em casos complexos mediante justificativa.

---

## 11. Alterações nesta Política

Esta Política pode ser atualizada periodicamente. Alterações relevantes serão comunicadas com antecedência mínima de 30 dias. A versão mais recente estará sempre disponível em [SITE]/privacidade.

---

## 12. Contato e Encarregado (DPO)

**Encarregado de Proteção de Dados:**  
E-mail: [EMAIL DO DPO]  
Endereço: [ENDEREÇO COMPLETO]

**Autoridade Nacional de Proteção de Dados (ANPD):**  
Site: https://www.gov.br/anpd

---

*[NOME DA EMPRESA] — CNPJ: [CNPJ]*
""".strip()


def seed_legal_documents(db: Session, created_by_user_id: int | None = None) -> None:
    """
    Insere os documentos legais iniciais se ainda não existirem documentos publicados.
    Seguro para rodar múltiplas vezes (idempotente).
    """
    now = datetime.now(UTC).replace(tzinfo=None)

    docs_to_seed = [
        {
            "key": DOCUMENT_KEY_TERMS,
            "title": "Termos de Uso",
            "content": TERMS_CONTENT.format(version=TERMS_VERSION),
            "version": TERMS_VERSION,
        },
        {
            "key": DOCUMENT_KEY_PRIVACY,
            "title": "Política de Privacidade",
            "content": PRIVACY_CONTENT.format(version=PRIVACY_VERSION),
            "version": PRIVACY_VERSION,
        },
    ]

    for spec in docs_to_seed:
        existing = (
            db.query(LegalDocument)
            .filter(
                LegalDocument.document_key == spec["key"],
                LegalDocument.status == STATUS_PUBLISHED,
            )
            .first()
        )
        if existing:
            continue

        doc = LegalDocument(
            document_key=spec["key"],
            title=spec["title"],
            content=spec["content"],
            version=spec["version"],
            status=STATUS_PUBLISHED,
            published_at=now,
            created_by=created_by_user_id,
            updated_by=created_by_user_id,
        )
        db.add(doc)

    db.commit()


if __name__ == "__main__":
    import os
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.database import Base

    DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./taskflow.db")
    engine = create_engine(DATABASE_URL)
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)
    session = SessionLocal()
    try:
        seed_legal_documents(session)
        print("✅ Documentos legais inseridos com sucesso.")
    finally:
        session.close()
