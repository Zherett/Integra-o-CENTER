import { sha256Sync } from '../utils/crypto';
import { calculateCompetitionLedgerEntries } from '../utils/rules';

function daysAgoISO(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createSeedData() {
  const defaultHash = sha256Sync('123456');

  const Usuarios = [
    {
      id_usuario: 'USR_01',
      username: 'admin1',
      senha_hash: defaultHash,
      nome_exibicao: 'Coordenação Geral',
      ativo: true,
    },
    {
      id_usuario: 'USR_02',
      username: 'admin2',
      senha_hash: defaultHash,
      nome_exibicao: 'Monitoria Pedagógica',
      ativo: true,
    },
  ];

  const Escolas = [
    { id_escola: 'ESC_01', nome_escola: 'EMEF Prof.ª Helena Silveira', ativa: true },
    { id_escola: 'ESC_02', nome_escola: 'EMEF Monteiro Lobato', ativa: true },
  ];

  const Turmas_Projeto = [
    {
      id_turma_proj: 'TRM_01',
      id_escola: 'ESC_01',
      nome_turma: '5º Ano A',
      segmento: '5_ANO',
      turno: 'Manhã',
      ativa: true,
    },
    {
      id_turma_proj: 'TRM_02',
      id_escola: 'ESC_01',
      nome_turma: 'Turma 1 Manhã',
      segmento: '6_A_9_ANO',
      turno: 'Manhã',
      ativa: true,
    },
    {
      id_turma_proj: 'TRM_03',
      id_escola: 'ESC_01',
      nome_turma: 'Turma 1 Tarde',
      segmento: '6_A_9_ANO',
      turno: 'Tarde',
      ativa: true,
    },
    {
      id_turma_proj: 'TRM_04',
      id_escola: 'ESC_02',
      nome_turma: '5º Ano B',
      segmento: '5_ANO',
      turno: 'Manhã',
      ativa: true,
    },
    {
      id_turma_proj: 'TRM_05',
      id_escola: 'ESC_02',
      nome_turma: 'Turma 2 Manhã',
      segmento: '6_A_9_ANO',
      turno: 'Manhã',
      ativa: true,
    },
    {
      id_turma_proj: 'TRM_06',
      id_escola: 'ESC_02',
      nome_turma: 'Turma 2 Tarde',
      segmento: '6_A_9_ANO',
      turno: 'Tarde',
      ativa: true,
    },
  ];

  const Alunos = [
    // EMEF Helena Silveira — 5º Ano A (TRM_01)
    { id_aluno: 'ALU_01', nome_completo: 'Ana Clara Mendonça', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_02', nome_completo: 'Bernardo Oliveira Lima', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_03', nome_completo: 'Camila Ferreira Santos', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_04', nome_completo: 'Davi Lucas Ribeiro', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_05', nome_completo: 'Eloá Cristina Souza', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_06', nome_completo: 'Felipe Gabriel Rocha', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', turma_origem: '5º Ano A', serie_origem: '5º', equipe: 'Logics', status: 'Ativo' },

    // EMEF Helena Silveira — Turma 1 Manhã 6º-9º (TRM_02)
    { id_aluno: 'ALU_07', nome_completo: 'Gabriela Martins Costa', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '6º Ano B', serie_origem: '6º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_08', nome_completo: 'Heitor Almeida Prado', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '7º Ano A', serie_origem: '7º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_09', nome_completo: 'Isabela Nogueira Dias', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '8º Ano A', serie_origem: '8º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_10', nome_completo: 'João Pedro Carvalho', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '7º Ano B', serie_origem: '7º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_11', nome_completo: 'Kauã Henrique Barbosa', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '9º Ano A', serie_origem: '9º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_12', nome_completo: 'Lara Beatriz Teixeira', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '8º Ano B', serie_origem: '8º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_13', nome_completo: 'Matheus Vinicius Lopes', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '9º Ano B', serie_origem: '9º', equipe: 'Logics', status: 'Ativo' },
    { id_aluno: 'ALU_14', nome_completo: 'Nicole Yasmin Araújo', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '6º Ano A', serie_origem: '6º', equipe: 'Logics', status: 'Ativo' },

    // EMEF Helena Silveira — Turma 1 Tarde 6º-9º (TRM_03)
    { id_aluno: 'ALU_15', nome_completo: 'Otávio Augusto Mendes', id_escola: 'ESC_01', id_turma_proj: 'TRM_03', turma_origem: '6º Ano C', serie_origem: '6º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_16', nome_completo: 'Pietra Vitoria Campos', id_escola: 'ESC_01', id_turma_proj: 'TRM_03', turma_origem: '7º Ano C', serie_origem: '7º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_17', nome_completo: 'Rafael Eduardo Moura', id_escola: 'ESC_01', id_turma_proj: 'TRM_03', turma_origem: '8º Ano C', serie_origem: '8º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_18', nome_completo: 'Sofia Helena Cardoso', id_escola: 'ESC_01', id_turma_proj: 'TRM_03', turma_origem: '9º Ano C', serie_origem: '9º', equipe: 'Logics', status: 'Ativo' },

    // EMEF Monteiro Lobato — 5º Ano B (TRM_04)
    { id_aluno: 'ALU_19', nome_completo: 'Arthur Miguel Gomes', id_escola: 'ESC_02', id_turma_proj: 'TRM_04', turma_origem: '5º Ano B', serie_origem: '5º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_20', nome_completo: 'Beatriz Alves Pereira', id_escola: 'ESC_02', id_turma_proj: 'TRM_04', turma_origem: '5º Ano B', serie_origem: '5º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_21', nome_completo: 'Caio César Nascimento', id_escola: 'ESC_02', id_turma_proj: 'TRM_04', turma_origem: '5º Ano B', serie_origem: '5º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_22', nome_completo: 'Daniela Moreira Pinto', id_escola: 'ESC_02', id_turma_proj: 'TRM_04', turma_origem: '5º Ano B', serie_origem: '5º', equipe: 'Logics', status: 'Ativo' },

    // EMEF Monteiro Lobato — Turma 2 Manhã 6º-9º (TRM_05)
    { id_aluno: 'ALU_23', nome_completo: 'Enzo Gabriel Batista', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '6º Ano A', serie_origem: '6º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_24', nome_completo: 'Fernanda Luiza Duarte', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '7º Ano A', serie_origem: '7º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_25', nome_completo: 'Gustavo Henrique Farias', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '8º Ano A', serie_origem: '8º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_26', nome_completo: 'Helena Vitória Freitas', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '9º Ano A', serie_origem: '9º', equipe: 'Logics', status: 'Ativo' },
    { id_aluno: 'ALU_27', nome_completo: 'Igor Mateus Cavalcante', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '7º Ano B', serie_origem: '7º', equipe: 'Logics', status: 'Ativo' },
    { id_aluno: 'ALU_28', nome_completo: 'Julia Rafaela Rezende', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', turma_origem: '8º Ano B', serie_origem: '8º', equipe: 'Sparks', status: 'Ativo' },

    // EMEF Monteiro Lobato — Turma 2 Tarde 6º-9º (TRM_06)
    { id_aluno: 'ALU_29', nome_completo: 'Lucas Eduardo Vieira', id_escola: 'ESC_02', id_turma_proj: 'TRM_06', turma_origem: '6º Ano B', serie_origem: '6º', equipe: 'Sparks', status: 'Ativo' },
    { id_aluno: 'ALU_30', nome_completo: 'Mariana Souza Brito', id_escola: 'ESC_02', id_turma_proj: 'TRM_06', turma_origem: '7º Ano B', serie_origem: '7º', equipe: 'Codex', status: 'Ativo' },
    { id_aluno: 'ALU_31', nome_completo: 'Nicolas Thiago Azevedo', id_escola: 'ESC_02', id_turma_proj: 'TRM_06', turma_origem: '8º Ano B', serie_origem: '8º', equipe: 'Nexus', status: 'Ativo' },
    { id_aluno: 'ALU_32', nome_completo: 'Yasmin Caroline Correia', id_escola: 'ESC_02', id_turma_proj: 'TRM_06', turma_origem: '9º Ano B', serie_origem: '9º', equipe: 'Logics', status: 'Ativo' },

    // Aluno Arquivado (para demonstrar preservação de histórico)
    { id_aluno: 'ALU_33', nome_completo: 'Pedro Henrique Santana (Transferido Rede)', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', turma_origem: '8º Ano A', serie_origem: '8º', equipe: 'Codex', status: 'Arquivado' },
  ];

  const Aulas = [
    {
      id_aula: 'AUL_01',
      ordem: 1,
      titulo: 'Boas-Vindas e Pensamento Computacional',
      imagem_url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
      descricao:
        'Apresentação das 4 equipes do Projeto Integração (Sparks, Codex, Nexus e Logics), combinado de convivência e introdução prática à decomposição de problemas com dinâmicas desplugadas em sala.',
      pilulas_json: JSON.stringify(['Atividade em grupo', 'Atividade competitiva']),
      para_5_ano: true,
      para_6_a_9: true,
    },
    {
      id_aula: 'AUL_02',
      ordem: 2,
      titulo: 'Algoritmos Desplugados e Sequenciamento',
      imagem_url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80',
      descricao:
        'Construção de instruções passo a passo com cartas de comando e tabuleiros lógicos. Ideal para consolidar leitura de fluxo e depuração colaborativa no 5º ano.',
      pilulas_json: JSON.stringify(['Atividade em grupo', 'Atividade para casa']),
      para_5_ano: true,
      para_6_a_9: false,
    },
    {
      id_aula: 'AUL_03',
      ordem: 3,
      titulo: 'Eletrônica Básica e Sensores de Distância',
      imagem_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
      descricao:
        'Montagem guiada de circuito em protoboard com LEDs, resistores e sensor ultrassônico. Leitura de dados no monitor serial e calibração em bancada para turmas de robótica.',
      pilulas_json: JSON.stringify(['Atividade em grupo', 'Robótica Prática']),
      para_5_ano: false,
      para_6_a_9: true,
    },
    {
      id_aula: 'AUL_04',
      ordem: 4,
      titulo: 'Programação em Blocos e Estruturas Condicionais',
      imagem_url: 'https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?auto=format&fit=crop&w=900&q=80',
      descricao:
        'Aplicação de blocos SE/SENÃO e laços de repetição para resolver desafios progressivos de tomada de decisão, preparando as equipes para a arena competitiva.',
      pilulas_json: JSON.stringify(['Atividade individual', 'Atividade para casa']),
      para_5_ano: true,
      para_6_a_9: true,
    },
    {
      id_aula: 'AUL_05',
      ordem: 5,
      titulo: 'Desafio de Arena: Robô Seguidor de Linha',
      imagem_url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=900&q=80',
      descricao:
        'Integração de sensores infravermelhos, controle de motores e ajuste de velocidade para completar a pista oficial em menor tempo e maior precisão.',
      pilulas_json: JSON.stringify(['Atividade em grupo', 'Atividade competitiva', 'Arena 2027']),
      para_5_ano: false,
      para_6_a_9: true,
    },
  ];

  const d14 = daysAgoISO(14);
  const d7 = daysAgoISO(7);
  const d3 = daysAgoISO(3);
  const d1 = daysAgoISO(1);

  const Aulas_Progresso = [
    { id_progresso: 'PRG_01', id_aula: 'AUL_01', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', concluida: true, data_conclusao: d14 },
    { id_progresso: 'PRG_02', id_aula: 'AUL_01', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', concluida: true, data_conclusao: d14 },
    { id_progresso: 'PRG_03', id_aula: 'AUL_01', id_escola: 'ESC_01', id_turma_proj: 'TRM_03', concluida: true, data_conclusao: d14 },
    { id_progresso: 'PRG_04', id_aula: 'AUL_01', id_escola: 'ESC_02', id_turma_proj: 'TRM_04', concluida: true, data_conclusao: d14 },
    { id_progresso: 'PRG_05', id_aula: 'AUL_01', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', concluida: true, data_conclusao: d7 },
    { id_progresso: 'PRG_06', id_aula: 'AUL_02', id_escola: 'ESC_01', id_turma_proj: 'TRM_01', concluida: true, data_conclusao: d7 },
    { id_progresso: 'PRG_07', id_aula: 'AUL_03', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', concluida: true, data_conclusao: d7 },
    { id_progresso: 'PRG_08', id_aula: 'AUL_03', id_escola: 'ESC_02', id_turma_proj: 'TRM_05', concluida: true, data_conclusao: d3 },
    { id_progresso: 'PRG_09', id_aula: 'AUL_04', id_escola: 'ESC_01', id_turma_proj: 'TRM_02', concluida: true, data_conclusao: d1 },
  ];

  // Attendance records
  const Chamada = [];
  let callCounter = 1;
  const addCall = (data, id_escola, id_turma_proj, id_aula, absentIds = []) => {
    const classStudents = Alunos.filter(
      (a) => a.id_turma_proj === id_turma_proj && a.status === 'Ativo'
    );
    for (const s of classStudents) {
      Chamada.push({
        id_chamada: `CHM_${String(callCounter++).padStart(3, '0')}`,
        data,
        id_escola,
        id_turma_proj,
        id_aula,
        id_aluno: s.id_aluno,
        status: absentIds.includes(s.id_aluno) ? 'Falta' : 'Presente',
      });
    }
  };

  addCall(d14, 'ESC_01', 'TRM_01', 'AUL_01', ['ALU_04']);
  addCall(d7, 'ESC_01', 'TRM_01', 'AUL_02', []);
  addCall(d7, 'ESC_01', 'TRM_02', 'AUL_03', ['ALU_08', 'ALU_13']);
  addCall(d3, 'ESC_02', 'TRM_05', 'AUL_03', ['ALU_25']);
  addCall(d1, 'ESC_01', 'TRM_02', 'AUL_04', ['ALU_10']);

  const Atividades = [
    { id_atividade: 'ATV_01', nome_atividade: 'Jogo da Memória Lógica' },
    { id_atividade: 'ATV_02', nome_atividade: 'Competição com Robôs' },
    { id_atividade: 'ATV_03', nome_atividade: 'Desafio da Torre Estrutural' },
    { id_atividade: 'ATV_04', nome_atividade: 'Quiz Relâmpago de Algoritmos' },
  ];

  const Modelos_Competicao = [
    {
      id_modelo: 'MOD_01',
      nome_competicao: 'Copa Memória Lógica — Etapa 1',
      id_atividade: 'ATV_01',
      pts_1: 100,
      pts_2: 80,
      pts_3: 60,
      pts_4: 40,
      criado_em: d14,
    },
    {
      id_modelo: 'MOD_02',
      nome_competicao: 'Arena Robótica — Pista Inicial',
      id_atividade: 'ATV_02',
      pts_1: 150,
      pts_2: 110,
      pts_3: 80,
      pts_4: 50,
      criado_em: d7,
    },
    {
      id_modelo: 'MOD_03',
      nome_competicao: 'Quiz de Condicionais — Rodada 1',
      id_atividade: 'ATV_04',
      pts_1: 100,
      pts_2: 80,
      pts_3: 60,
      pts_4: 40,
      criado_em: d3,
    },
  ];

  const Execucoes_Competicao = [
    {
      id_execucao: 'EXE_01',
      id_modelo: 'MOD_01',
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_01',
      data: d14,
      // Empate em 1º lugar (Sparks e Codex recebem 100 pts cada!)
      resultado_json: JSON.stringify({ Sparks: 1, Codex: 1, Nexus: 2, Logics: 3 }),
    },
    {
      id_execucao: 'EXE_02',
      id_modelo: 'MOD_02',
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_02',
      data: d7,
      // ALU_08 (Sparks) e ALU_13 (Logics) faltaram nesta data -> recebem 50%
      resultado_json: JSON.stringify({ Sparks: 2, Codex: 3, Nexus: 1, Logics: 4 }),
    },
    {
      id_execucao: 'EXE_03',
      id_modelo: 'MOD_03',
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_05',
      data: d3,
      // Codex ausente (0 pts, sem lançamento) e ALU_25 (Nexus) faltou -> 50%
      resultado_json: JSON.stringify({ Sparks: 2, Codex: 0, Nexus: 1, Logics: 3 }),
    },
  ];

  const Extrato_Pontos = [];

  for (const ex of Execucoes_Competicao) {
    const modelo = Modelos_Competicao.find((m) => m.id_modelo === ex.id_modelo);
    const { entries } = calculateCompetitionLedgerEntries({
      id_execucao: ex.id_execucao,
      data: ex.data,
      id_turma_proj: ex.id_turma_proj,
      modelo,
      resultado: ex.resultado_json,
      alunos: Alunos,
      chamadas: Chamada,
      assumeAllPresent: false,
    });
    Extrato_Pontos.push(...entries);
  }

  // Manual bonuses & penalties + archived student history
  Extrato_Pontos.push(
    {
      id_lancamento: 'LANC_BON_01',
      data: d7,
      id_aluno: 'ALU_01',
      id_turma_proj: 'TRM_01',
      equipe: 'Sparks',
      tipo: 'Bonificacao',
      origem_id: 'MANUAL',
      descricao: 'Auxílio exemplar na organização dos kits da sala',
      pontos: 25,
    },
    {
      id_lancamento: 'LANC_BON_02',
      data: d3,
      id_aluno: 'ALU_11',
      id_turma_proj: 'TRM_02',
      equipe: 'Nexus',
      tipo: 'Bonificacao',
      origem_id: 'MANUAL',
      descricao: 'Destaque em liderança e depuração do sensor ultrassônico',
      pontos: 30,
    },
    {
      id_lancamento: 'LANC_PEN_01',
      data: d1,
      id_aluno: 'ALU_13',
      id_turma_proj: 'TRM_02',
      equipe: 'Logics',
      tipo: 'Penalidade',
      origem_id: 'MANUAL',
      descricao: 'Descumprimento do combinado de conservação de componentes',
      pontos: -15,
    },
    {
      id_lancamento: 'LANC_ARQ_01',
      data: d14,
      id_aluno: 'ALU_33',
      id_turma_proj: 'TRM_02',
      equipe: 'Codex',
      tipo: 'Bonificacao',
      origem_id: 'MANUAL',
      descricao: 'Participação destaque antes da transferência da rede',
      pontos: 40,
    }
  );

  const Agenda_Semanal = [
    // SEGUNDA — EMEF Prof.ª Helena Silveira
    {
      id_agenda: 'AGD_01',
      dia_semana: 'SEGUNDA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_01',
      turno: 'Manhã',
      tempo: '1º TEMPO',
      horario: '07:30 - 08:20',
      ordem_atendimento: 1,
      observacao: '',
    },
    {
      id_agenda: 'AGD_02',
      dia_semana: 'SEGUNDA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_02',
      turno: 'Manhã',
      tempo: '2º TEMPO',
      horario: '08:30 - 09:20',
      ordem_atendimento: 2,
      observacao: '',
    },
    {
      id_agenda: 'AGD_03',
      dia_semana: 'SEGUNDA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_03',
      turno: 'Tarde',
      tempo: '1º TEMPO',
      horario: '13:30 - 14:20',
      ordem_atendimento: 3,
      observacao: '',
    },

    // TERÇA — EMEF Monteiro Lobato
    {
      id_agenda: 'AGD_04',
      dia_semana: 'TERCA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_04',
      turno: 'Manhã',
      tempo: '1º TEMPO',
      horario: '07:30 - 08:20',
      ordem_atendimento: 1,
      observacao: '',
    },
    {
      id_agenda: 'AGD_05',
      dia_semana: 'TERCA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_05',
      turno: 'Manhã',
      tempo: '2º TEMPO',
      horario: '08:30 - 09:20',
      ordem_atendimento: 2,
      observacao: '',
    },
    {
      id_agenda: 'AGD_06',
      dia_semana: 'TERCA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_06',
      turno: 'Tarde',
      tempo: '1º TEMPO',
      horario: '13:30 - 14:20',
      ordem_atendimento: 3,
      observacao: '',
    },

    // QUARTA — EMEF Prof.ª Helena Silveira
    {
      id_agenda: 'AGD_07',
      dia_semana: 'QUARTA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_01',
      turno: 'Manhã',
      tempo: '1º TEMPO',
      horario: '07:30 - 08:20',
      ordem_atendimento: 1,
      observacao: '',
    },
    {
      id_agenda: 'AGD_08',
      dia_semana: 'QUARTA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_03',
      turno: 'Tarde',
      tempo: '2º TEMPO',
      horario: '14:30 - 15:20',
      ordem_atendimento: 2,
      observacao: '',
    },

    // QUINTA — Duas escolas no mesmo dia
    {
      id_agenda: 'AGD_09',
      dia_semana: 'QUINTA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 1,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_02',
      turno: 'Manhã',
      tempo: '1º TEMPO',
      horario: '07:30 - 08:20',
      ordem_atendimento: 1,
      observacao: '',
    },
    {
      id_agenda: 'AGD_10',
      dia_semana: 'QUINTA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 2,
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_05',
      turno: 'Manhã',
      tempo: '3º TEMPO',
      horario: '09:40 - 10:30',
      ordem_atendimento: 1,
      observacao: '',
    },
    {
      id_agenda: 'AGD_11',
      dia_semana: 'QUINTA',
      tipo_registro: 'ESCOLA',
      ordem_escola: 2,
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_06',
      turno: 'Tarde',
      tempo: '2º TEMPO',
      horario: '14:30 - 15:20',
      ordem_atendimento: 2,
      observacao: '',
    },

    // SEXTA — Atividade Interna
    {
      id_agenda: 'AGD_12',
      dia_semana: 'SEXTA',
      tipo_registro: 'ATIVIDADE_INTERNA',
      ordem_escola: 1,
      id_escola: '',
      id_turma_proj: '',
      turno: '',
      tempo: '',
      horario: '',
      ordem_atendimento: 1,
      observacao: 'Atividade no Prédio / Outras atividades',
    },
  ];

  const Atividades_Extras = [
    {
      id_atividade_extra: 'EXT_01',
      nome: 'Reunião de Alinhamento — Secretaria de Educação',
      data: d7,
      descricao:
        'Alinhamento pedagógico com a coordenação da Secretaria de Educação sobre o cronograma bimestral do Projeto Integração e logística de entrega dos novos kits de robótica.',
      criado_em: d7,
    },
    {
      id_atividade_extra: 'EXT_02',
      nome: 'Participação na Inauguração do Espaço Maker Municipal',
      data: d1,
      descricao:
        'Acompanhamento institucional da inauguração do novo Espaço Maker com demonstração prática das equipes de robótica e apresentação dos resultados iniciais do ciclo 2027.',
      criado_em: d1,
    },
  ];

  return {
    Usuarios,
    Escolas,
    Turmas_Projeto,
    Alunos,
    Chamada,
    Atividades,
    Modelos_Competicao,
    Execucoes_Competicao,
    Extrato_Pontos,
    Aulas,
    Aulas_Progresso,
    Agenda_Semanal,
    Atividades_Extras,
  };
}
