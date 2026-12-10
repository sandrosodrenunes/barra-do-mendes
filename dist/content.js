export const polls = [
  { id: 'prefeito', title: 'Como você avalia a gestão do prefeito Dr. Néu?', image: 'https://f.i.uol.com.br/folha/eleicoes/2024/ba/barra-do-mendes/11_1086535.jpg?20250102153041=', initials: 'DN', photoName: 'Dr. Néu', options: ['Boa', 'Regular', 'Ruim', 'Prefiro não opinar'] },
  { id: 'vereador', title: 'Como você avalia o mandato do vereador Matheus Fideles?', image: 'https://www.cmbarradomendes.ba.gov.br/arquivos/vereadores/682cd179cbbd5.jpg', initials: 'MF', photoName: 'Matheus Fideles', options: ['Bom', 'Regular', 'Ruim', 'Prefiro não opinar'] },
  {
    id: 'presidencia',
    title: 'Quem você gostaria de ver na presidência da Câmara?',
    initials: 'CM',
    image: 'camara-perfis.webp',
    imageCaption: 'Montagem do protótipo',
    options: [
      'Adriana', 'Bastos', 'Beto da Queimada', 'Eliene', 'Matheus Fideles',
      'Medrado', 'Plinio', 'Suely', 'Vitor Alcântara', 'Prefiro não opinar'
    ],
    note: 'Opções baseadas na lista de vereadores em exercício publicada pela Câmara Municipal.'
  }
];

export const stories = [
  {
    title: 'Como você avalia a gestão de Tonho de Napo?',
    image: 'https://www.bnews.com.br/media/uploads/agosto_2024/vereador-barra-do-mendes-bahia_w.jpg',
    imageLabel: 'Foto de arquivo · BNews',
    imageAlt: 'Tonho de Napo em um estúdio de rádio',
    status: 'Aguarde a próxima enquete',
    source: 'https://www.bnews.com.br/noticias/politica/cassacao-de-mandato-do-prefeito-e-anulado-pela-comarca-de-barra-do-mendes-entenda.html',
    body: 'Como você avalia a gestão de Tonho de Napo, ex-prefeito de Barra do Mendes? A votação será aberta em breve.'
  },
  {
    title: 'Como você avalia o mandato de Vitor Alcântara?',
    image: 'https://www.cmbarradomendes.ba.gov.br/arquivos/vereadores/682cd2a07bc91.jpg',
    imageLabel: 'Foto: Câmara Municipal',
    imageAlt: 'Vitor Alcântara',
    status: 'Aguarde a próxima enquete',
    source: 'https://www.cmbarradomendes.ba.gov.br/vereadores',
    body: 'Em breve, você poderá avaliar a atuação do vereador Vitor Alcântara na Câmara de Barra do Mendes.'
  },
  {
    title: 'Como você avalia o mandato de Suely?',
    image: 'https://www.cmbarradomendes.ba.gov.br/arquivos/vereadores/682cd256257d7.jpg',
    imageLabel: 'Foto: Câmara Municipal',
    imageAlt: 'Suely',
    status: 'Aguarde a próxima enquete',
    source: 'https://www.cmbarradomendes.ba.gov.br/vereadores',
    body: 'Em breve, você poderá avaliar a atuação da vereadora Suely na Câmara de Barra do Mendes.'
  }
];
