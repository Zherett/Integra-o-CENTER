import { formatDateBR, getTodayISO } from './formatters';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeFilename(reportType, startDate, endDate, ext) {
  const s = String(startDate || getTodayISO()).replace(/-/g, '');
  const e = String(endDate || getTodayISO()).replace(/-/g, '');
  const prefix = reportType === 'weekly' ? 'relatorio_semanal' : 'relatorio_periodo';
  return `${prefix}_integracao_${s}_${e}.${ext}`;
}

/**
 * Builds an editable Microsoft Word (.docx) Blob (lazy-loading `docx` on demand).
 */
export async function buildActivityReportDocxBlob(
  report,
  { reportType = 'weekly', title, schoolLabel = 'Todas as Escolas' } = {}
) {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import('docx');

  const periodStr = `${formatDateBR(report.period.startDate)} a ${formatDateBR(report.period.endDate)}`;
  const issuedStr = formatDateBR(getTodayISO());
  const docTitle =
    title ||
    (reportType === 'weekly'
      ? 'Relatório Semanal de Atividades'
      : 'Relatório de Atividades por Período');

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  };

  const makeHeaderCell = (text) =>
    new TableCell({
      borders: cellBorder,
      shading: { type: ShadingType.CLEAR, fill: '5B21B6' },
      children: [
        new Paragraph({
          children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 20 })],
          spacing: { before: 80, after: 80 },
        }),
      ],
    });

  const makeCell = (text, bold = false) =>
    new TableCell({
      borders: cellBorder,
      children: [
        new Paragraph({
          children: [new TextRun({ text: String(text ?? '—'), bold, size: 20, color: '1E293B' })],
          spacing: { before: 60, after: 60 },
        }),
      ],
    });

  // Preserve multi-line user descriptions cleanly as individual Word paragraphs
  const makeMultilineParagraphs = (text, afterLast = 80) => {
    const lines = String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trimEnd());
    return lines.map(
      (line, idx) =>
        new Paragraph({
          spacing: { after: idx === lines.length - 1 ? afterLast : 40 },
          children: [new TextRun({ text: line, size: 20, color: '334155' })],
        })
    );
  };

  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'SECRETARIA DE EDUCAÇÃO • PROJETO INTEGRAÇÃO (CICLO 2027)',
          bold: true,
          color: '5B21B6',
          size: 20,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 120 },
      children: [new TextRun({ text: docTitle, bold: true, size: 32, color: '0F172A' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Período: ${periodStr}   |   Escopo: ${schoolLabel}   |   Emitido em: ${issuedStr}`,
          size: 19,
          color: '475569',
        }),
      ],
    }),

    // Summary Table
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell('Aulas Distintas'),
            makeHeaderCell('Aplicações em Sala'),
            makeHeaderCell('Competições'),
            makeHeaderCell('Atividades Extras'),
            makeHeaderCell('Escolas Atendidas'),
          ],
        }),
        new TableRow({
          children: [
            makeCell(report.summary.distinctLessons, true),
            makeCell(report.summary.totalLessonApplications, true),
            makeCell(report.summary.totalCompetitionApplications, true),
            makeCell(report.summary.totalExtraActivities, true),
            makeCell(report.summary.schoolsAttended, true),
          ],
        }),
      ],
    }),

    // Section 1: Lessons
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 320, after: 140 },
      children: [
        new TextRun({
          text: `1. Atividades e Aulas Realizadas em Sala (${report.lessons.length} distintas)`,
          bold: true,
          color: '5B21B6',
          size: 26,
        }),
      ],
    }),
  ];

  if (report.lessons.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: 'Nenhuma aula registrada como concluída neste período.',
            italics: true,
            color: '64748B',
            size: 20,
          }),
        ],
      })
    );
  } else {
    report.lessons.forEach((lesson, index) => {
      const vezesLabel =
        lesson.totalAplicacoes === 1
          ? 'Aplicada 1 vez'
          : `Aplicada ${lesson.totalAplicacoes} vezes`;

      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [
            new TextRun({
              text: `${index + 1}. ${lesson.titulo} `,
              bold: true,
              size: 22,
              color: '0F172A',
            }),
            new TextRun({
              text: `(${vezesLabel})`,
              bold: true,
              size: 20,
              color: '6D28D9',
            }),
          ],
        })
      );

      if (lesson.descricao) {
        children.push(...makeMultilineParagraphs(lesson.descricao, 80));
      }

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                makeHeaderCell('Data'),
                makeHeaderCell('Escola'),
                makeHeaderCell('Turma'),
                makeHeaderCell('Turno'),
              ],
            }),
            ...lesson.aplicacoes.map(
              (app) =>
                new TableRow({
                  children: [
                    makeCell(formatDateBR(app.data)),
                    makeCell(app.nome_escola),
                    makeCell(app.nome_turma, true),
                    makeCell(app.turno || '—'),
                  ],
                })
            ),
          ],
        })
      );
    });
  }

  // Section 2: Competitions
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 320, after: 140 },
      children: [
        new TextRun({
          text: `2. Competições Realizadas em Sala (${report.competitions.length} distintas)`,
          bold: true,
          color: '5B21B6',
          size: 26,
        }),
      ],
    })
  );

  if (report.competitions.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: 'Nenhuma competição executada neste período.',
            italics: true,
            color: '64748B',
            size: 20,
          }),
        ],
      })
    );
  } else {
    report.competitions.forEach((comp, index) => {
      const vezesLabel =
        comp.totalAplicacoes === 1
          ? 'Realizada 1 vez'
          : `Realizada ${comp.totalAplicacoes} vezes`;

      children.push(
        new Paragraph({
          spacing: { before: 160, after: 80 },
          children: [
            new TextRun({
              text: `${index + 1}. ${comp.nome_competicao} `,
              bold: true,
              size: 22,
              color: '0F172A',
            }),
            new TextRun({
              text: comp.nome_atividade
                ? `— ${comp.nome_atividade} (${vezesLabel})`
                : `(${vezesLabel})`,
              bold: true,
              size: 20,
              color: '6D28D9',
            }),
          ],
        })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                makeHeaderCell('Data'),
                makeHeaderCell('Escola'),
                makeHeaderCell('Turma'),
                makeHeaderCell('Pódio'),
              ],
            }),
            ...comp.aplicacoes.map(
              (app) =>
                new TableRow({
                  children: [
                    makeCell(formatDateBR(app.data)),
                    makeCell(app.nome_escola),
                    makeCell(app.nome_turma, true),
                    makeCell(app.podiumResumo || '—'),
                  ],
                })
            ),
          ],
        })
      );
    });
  }

  // Section 3: Extra Activities
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 320, after: 140 },
      children: [
        new TextRun({
          text: `3. Atividades Extras e Eventos Institucionais (${report.extraActivities.length})`,
          bold: true,
          color: '5B21B6',
          size: 26,
        }),
      ],
    })
  );

  if (report.extraActivities.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: 'Nenhuma atividade extra registrada neste período.',
            italics: true,
            color: '64748B',
            size: 20,
          }),
        ],
      })
    );
  } else {
    report.extraActivities.forEach((ext, index) => {
      children.push(
        new Paragraph({
          spacing: { before: 140, after: 40 },
          children: [
            new TextRun({
              text: `${index + 1}. ${ext.nome} `,
              bold: true,
              size: 22,
              color: '0F172A',
            }),
            new TextRun({
              text: `(${formatDateBR(ext.data)})`,
              bold: true,
              size: 20,
              color: '6D28D9',
            }),
          ],
        }),
        ...makeMultilineParagraphs(ext.descricao, 100)
      );
    });
  }

  children.push(
    new Paragraph({
      spacing: { before: 360 },
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: `Gerado automaticamente pelo Painel de Monitoria • Projeto Integração 2027 (${issuedStr})`,
          italics: true,
          size: 17,
          color: '64748B',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBlob(doc);
}

export async function exportActivityReportDocx(report, options = {}) {
  const blob = await buildActivityReportDocxBlob(report, options);
  triggerDownload(
    blob,
    makeFilename(
      options.reportType || 'weekly',
      report.period.startDate,
      report.period.endDate,
      'docx'
    )
  );
}

/**
 * Builds a paginated jsPDF document (lazy-loading `jspdf` + `jspdf-autotable` on demand).
 */
export async function buildActivityReportPdfDoc(
  report,
  { reportType = 'weekly', title, schoolLabel = 'Todas as Escolas' } = {}
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const periodStr = `${formatDateBR(report.period.startDate)} a ${formatDateBR(report.period.endDate)}`;
  const issuedStr = formatDateBR(getTodayISO());
  const docTitle =
    title ||
    (reportType === 'weekly'
      ? 'Relatório Semanal de Atividades'
      : 'Relatório de Atividades por Período');

  // Wrap metadata cleanly so long school names never clip past right margin
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  const metaLines = doc.splitTextToSize(
    `Período: ${periodStr}  |  Escopo: ${schoolLabel}  |  Emitido: ${issuedStr}`,
    contentWidth
  );
  const bannerHeight = 25 + metaLines.length * 4.5;

  doc.setFillColor(91, 33, 182);
  doc.rect(0, 0, pageWidth, bannerHeight, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SECRETARIA DE EDUCAÇÃO  •  PROJETO INTEGRAÇÃO (CICLO 2027)', margin, 10.5);
  doc.setFontSize(14.5);
  doc.text(docTitle, margin, 18.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(metaLines, margin, 24.5);

  let y = bannerHeight + 7;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        'Aulas Distintas',
        'Aplicações em Sala',
        'Competições',
        'Atividades Extras',
        'Escolas Atendidas',
      ],
    ],
    body: [
      [
        String(report.summary.distinctLessons),
        String(report.summary.totalLessonApplications),
        String(report.summary.totalCompetitionApplications),
        String(report.summary.totalExtraActivities),
        String(report.summary.schoolsAttended),
      ],
    ],
    headStyles: { fillColor: [76, 29, 149], textColor: 255, fontSize: 8.5, halign: 'center' },
    bodyStyles: { fontStyle: 'bold', fontSize: 10, halign: 'center', textColor: [15, 23, 42] },
    theme: 'grid',
  });

  y = doc.lastAutoTable.finalY + 9;

  const ensureSpace = (needed = 24) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionTitle = (text) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(91, 33, 182);
    doc.text(text, margin, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };

  // Section 1: Lessons
  drawSectionTitle(`1. Atividades e Aulas Realizadas em Sala (${report.lessons.length} distintas)`);

  if (report.lessons.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma aula registrada como concluída neste período.', margin, y);
    y += 8;
  } else {
    report.lessons.forEach((lesson, idx) => {
      ensureSpace(26);
      const vezesLabel =
        lesson.totalAplicacoes === 1
          ? 'Aplicada 1 vez'
          : `Aplicada ${lesson.totalAplicacoes} vezes`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      const headingLines = doc.splitTextToSize(
        `${idx + 1}. ${lesson.titulo}  (${vezesLabel})`,
        contentWidth
      );
      doc.text(headingLines, margin, y);
      y += headingLines.length * 5;

      if (lesson.descricao) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        const descLines = doc.splitTextToSize(lesson.descricao, contentWidth);
        ensureSpace(descLines.length * 4.5 + 10);
        doc.text(descLines, margin, y);
        y += descLines.length * 4.3 + 2;
      }

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Data', 'Escola', 'Turma', 'Turno']],
        body: lesson.aplicacoes.map((a) => [
          formatDateBR(a.data),
          a.nome_escola,
          a.nome_turma,
          a.turno || '—',
        ]),
        headStyles: { fillColor: [109, 40, 217], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
        theme: 'striped',
      });

      y = doc.lastAutoTable.finalY + 7;
    });
  }

  // Section 2: Competitions
  drawSectionTitle(`2. Competições Realizadas em Sala (${report.competitions.length} distintas)`);

  if (report.competitions.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma competição executada neste período.', margin, y);
    y += 8;
  } else {
    report.competitions.forEach((comp, idx) => {
      ensureSpace(24);
      const vezesLabel =
        comp.totalAplicacoes === 1
          ? 'Realizada 1 vez'
          : `Realizada ${comp.totalAplicacoes} vezes`;
      const subtitle = comp.nome_atividade ? ` — ${comp.nome_atividade}` : '';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      const lines = doc.splitTextToSize(
        `${idx + 1}. ${comp.nome_competicao}${subtitle}  (${vezesLabel})`,
        contentWidth
      );
      doc.text(lines, margin, y);
      y += lines.length * 5 + 1;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Data', 'Escola', 'Turma', 'Pódio']],
        body: comp.aplicacoes.map((a) => [
          formatDateBR(a.data),
          a.nome_escola,
          a.nome_turma,
          a.podiumResumo || '—',
        ]),
        headStyles: { fillColor: [109, 40, 217], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
        theme: 'striped',
      });

      y = doc.lastAutoTable.finalY + 7;
    });
  }

  // Section 3: Extra Activities
  drawSectionTitle(
    `3. Atividades Extras e Eventos Institucionais (${report.extraActivities.length})`
  );

  if (report.extraActivities.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma atividade extra registrada neste período.', margin, y);
    y += 8;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Data', 'Atividade / Evento', 'Descrição']],
      body: report.extraActivities.map((ext) => [
        formatDateBR(ext.data),
        ext.nome,
        ext.descricao,
      ]),
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 52, fontStyle: 'bold' },
      },
      headStyles: { fillColor: [109, 40, 217], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      theme: 'striped',
    });
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const pageH = doc.internal.pageSize.getHeight();
    doc.text('Projeto Integração 2027 — Relatório Institucional', margin, pageH - 8);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin, pageH - 8, { align: 'right' });
  }

  return doc;
}

export async function exportActivityReportPdf(report, options = {}) {
  const doc = await buildActivityReportPdfDoc(report, options);
  doc.save(
    makeFilename(
      options.reportType || 'weekly',
      report.period.startDate,
      report.period.endDate,
      'pdf'
    )
  );
}
