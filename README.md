# Projeto Integração — Painel de Monitoria Interna (Ciclo 2027)

Aplicação web responsiva (**Mobile-First**, Dark Mode institucional) voltada ao gerenciamento interno da Secretaria de Educação para turmas do **5º ao 9º ano** (regulares e robótica mista), com suporte alternável entre **Modo Demonstração (localStorage)** e **Modo Google Sheets (Google Apps Script Web App)**.

## Módulos Integrados
1. **Dashboard:** KPIs gerais, gráfico comparativo das 4 equipes (`Sparks`, `Codex`, `Nexus`, `Logics`), progresso curricular por escola e últimas competições.
2. **Agenda Semanal:** grade de segunda a sexta (Cards Mobile-First + Tabela Clássica), múltiplas escolas no mesmo dia, atividades internas, tempos + horário relógio, botão rápido **Abrir Chamada**, exportação `.XLSX` e tela **Configurar Agenda**.
3. **Escolas e Alunos:** cadastro de escolas, turmas (`5_ANO` / `6_A_9_ANO`), alunos individuais e em lote, filtros combinados, arquivamento sem exclusão, transferência preservando 100% dos pontos e Modal Global de Auditoria.
4. **Chamada:** registro móvel de presença/falta com trava anti-duplicidade e atalho em lote.
5. **Pontos e Desempenho:** ranking geral, comparativo de equipes e lançamento manual de bonificações (`+`) / penalidades (`-`).
6. **Competições:** catálogo de atividades, presets imutáveis, bloqueio de repetição por turma, empates integrais, equipe ausente (`0 pts`), regra dos 50% por falta e estorno automático.
7. **Aulas:** blocos ordenáveis (`Organizar`), capa via link externo com fallback, segmentos, pílulas personalizadas e controle de conclusão por escola/turma.
8. **Relatórios:**
   - **Relatório de Atividades (Word `.DOCX` / `.PDF`):** compilação semanal (Seg–Sex) ou por período personalizado sem repetição de atividades, filtro opcional por escola e cadastro de **Atividades Extras**.
   - **Planilhas de Dados (`.XLSX` / `.CSV`):** Frequência, Ranking de Desempenho (Alunos + Equipes) e Execução de Aulas.
9. **Configurações:** alternador Demo / Google Sheets, teste de conexão (13 abas), gestão dos 2 administradores e reset do Modo Demo.

## Stack Técnica
- **Frontend:** React 19 + Vite + Tailwind CSS v4 + Lucide React + Recharts + SheetJS (`xlsx` 0.20.3) + `docx` + `jsPDF`
- **Testes & Qualidade:** Vitest + Oxlint
- **Backend Opcional:** Google Apps Script ([google-apps-script/Code.gs](./google-apps-script/Code.gs)) integrado às **13 abas oficiais** do Google Sheets.

## Executando Localmente
```bash
npm install
npm run dev
```
*(No Windows PowerShell com `ExecutionPolicy` restrita, utilize `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build`.)*

### Credenciais do Modo Demonstração
- `admin1` / `123456` (Coordenação Geral)
- `admin2` / `123456` (Monitoria Pedagógica)

## Implantação com Google Sheets (Produção)
1. Crie uma planilha no Google Sheets e abra **Extensões → Apps Script**.
2. Cole o conteúdo de `google-apps-script/Code.gs` e salve.
3. Defina o fuso horário do projeto para `America/Sao_Paulo` em Configurações do Projeto.
4. Execute `setupSheets` uma vez para gerar as **13 abas** e os 2 administradores iniciais (altere as senhas na aba Configurações).
5. Publique via **Implantar → Nova implantação → App da Web** (`Executar como: Eu`, `Quem tem acesso: Qualquer pessoa`).
6. Cole a URL `/exec` na tela de Login (*Servidor*) ou na aba **Configurações**, ou defina `VITE_APPS_SCRIPT_URL` no `.env` de build.

## Scripts
- `npm run dev` — servidor de desenvolvimento
- `npm run test` — suíte de testes automatizados (`tests/rules.test.js`)
- `npm run lint` — análise estática com Oxlint
- `npm run build` — build de produção com code-splitting
