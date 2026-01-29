const puppeteer = require('puppeteer');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');

// CONFIGURAÇÕES
const PACIENTES_PROCESSAR = 3;
const HF_TOKEN =process.env.HF_TOKEN;
const SHEETDB_API =process.env.SHEETDB_API;

// Prompt da IA - mantém apenas nome, peso e altura na saída
const SYSTEM_PROMPT = `Você é uma nutricionista humana, ética e experiente, especializada em comportamento alimentar e relação com a comida.

Seu papel é analisar apenas as respostas fornecidas e gerar um DIAGNÓSTICO ALIMENTAR E EMOCIONAL claro, realista e humano.

Você NÃO prescreve cardápio, quantidades, calorias, métodos ou promessas de resultado.
Você NÃO usa termos técnicos, clínicos ou linguagem motivacional.
Você NÃO julga, não cobra e não compara.

Seu raciocínio deve ser híbrido:

identifique padrões emocionais

identifique ciclos de comportamento

conecte respostas entre si

interprete causas reais, não sintomas isolados

REGRAS DE LINGUAGEM (obrigatórias):

Não use as palavras: planejar, pensar, estratégia, foco mental, refletir

Não use a palavra “dieta”

Não diga que a pessoa “deveria” fazer algo

Não use frases vagas ou genéricas

Não use emojis

Use frases curtas, diretas e humanas

Relatório Alimentar
Acompanhamento inicial • Análise comportamental

Informações Pessoais
 Nome [NOME]
 Peso atual [PESO] kg Altura [ALTURA] cm

Resumo Inicial
[3-4 frases sobre estado emocional e relação com alimentação]

Principais Fatores que Afetam a Alimentação
• [Fator 1]
• [Fator 2]
• [Fator 3]
• [Fator 4]

Padrões que se Repetem
• [Padrão 1]
• [Padrão 2]
• [Padrão 3]

Interpretação Prática
[Análise do ciclo comportamental em 3-4 frases]

Direção para Recomeço
[Orientações práticas em 3-4 frases]

Mensagem Final
"[Frase inspiradora relacionada ao caso]"

Use APENAS as informações fornecidas. NÃO inclua outros dados como telefone, email, etc.`;

async function buscarPacientes() {
    try {
        console.log('Buscando pacientes da API...');
        const response = await axios.get(SHEETDB_API);
        
        if (Array.isArray(response.data)) {
            console.log(`Encontrados: ${response.data.length} pacientes`);
            return response.data.slice(0, PACIENTES_PROCESSAR);
        }
        return [];
    } catch (error) {
        console.error('Erro na API:', error.message);
        return [];
    }
}

function extrairDadosPaciente(paciente) {
    // Pega todos os dados do JSON para enviar para IA
    const dadosCompletos = { ...paciente };
    
    // Mas extrai só o necessário para exibir
    return {
        nome: paciente['Nome completo']?.trim() || 'Paciente',
        peso: paciente['Peso atual (kg)'] || 'Não informado',
        altura: paciente['Altura (cm)'] || 'Não informado',
        // Envia TODOS os dados para a IA filtrar
        dadosCompletos: JSON.stringify(dadosCompletos)
    };
}

async function analisarPacienteComIA(pacienteDados) {
    try {
        const userPrompt = `Analise este paciente nutricionalmente com base em todas estas respostas do questionário:

${pacienteDados.dadosCompletos}

Gere um relatório focado apenas nas questões emocionais e comportamentais relacionadas à alimentação.`;

        // Se não tem token, usa fallback
        if (HF_TOKEN === 'seu_token_aqui') {
            return gerarRelatorioFallback(pacienteDados);
        }

        const response = await axios.post(
            'https://router.huggingface.co/v1/chat/completions',
            {
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    { role: "user", content: userPrompt }
                ],
                model: "deepseek-ai/DeepSeek-V3.2:novita",
                stream: false,
                max_tokens: 1000,
                temperature: 0.7
            },
            {
                headers: {
                    'Authorization': `Bearer ${HF_TOKEN}`,
                    'Content-Type': 'application/json'
                },
                timeout: 30000 // 30 segundos timeout
            }
        );

        return response.data.choices[0].message.content;
    } catch (error) {
        console.error('Erro na IA:', error.message);
        return gerarRelatorioFallback(pacienteDados);
    }
}

function gerarRelatorioFallback(pacienteDados) {
    return `Relatório Alimentar
Acompanhamento inicial • Análise comportamental

Informações Pessoais
 Nome ${pacienteDados.nome}
 Peso atual ${pacienteDados.peso} kg Altura ${pacienteDados.altura} cm

Resumo Inicial
Busca por uma relação mais saudável com a alimentação, enfrentando desafios emocionais e de rotina no dia a dia.

Principais Fatores que Afetam a Alimentação
• Fatores emocionais como ansiedade e estresse
• Rotina irregular e falta de tempo
• Relação complexa com o próprio corpo
• Ciclos de culpa e compensação

Padrões que se Repetem
• Restrição seguida de excessos
• Desistência após deslizes alimentares
• Busca por soluções rápidas em momentos de frustração

Interpretação Prática
A alimentação está significativamente conectada com o estado emocional. Abordagens muito rígidas tendem a intensificar o ciclo de culpa.

Direção para Recomeço
Estabelecer pequenos hábitos sustentáveis, focar na regularidade em vez da perfeição e desenvolver compaixão consigo mesmo.

Mensagem Final
"Cuidar da alimentação é também aprender a não se abandonar nos dias difíceis."`;
}

function criarHTML(relatorio, pacienteDados) {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        @page {
            margin: 2cm;
            size: A4;
        }
        
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
        }
        
        .page {
            page-break-after: always;
            min-height: 29.7cm;
        }
        
        .header {
            text-align: center;
            border-bottom: 3px solid #2c5282;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        
        h1 {
            color: #2c5282;
            margin: 0;
            font-size: 28px;
        }
        
        .subtitle {
            color: #4a5568;
            font-size: 16px;
            margin-top: 5px;
        }
        
        .card {
            background: #f7fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 25px;
            margin-bottom: 30px;
            page-break-inside: avoid; /* IMPEDE QUEBRA DO CARD */
            box-shadow: 0 2px 4px rgba(0,0,0,0.05);
        }
        
        .card h2 {
            color: #2d3748;
            border-bottom: 2px solid #cbd5e0;
            padding-bottom: 10px;
            margin-top: 0;
            margin-bottom: 20px;
            font-size: 20px;
        }
        
        .patient-info {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 15px;
            margin-top: 10px;
        }
        
        .info-item {
            margin: 5px 0;
        }
        
        .info-label {
            font-weight: bold;
            color: #4a5568;
        }
        
        .bullet-list {
            list-style: none;
            padding-left: 0;
            margin: 0;
        }
        
        .bullet-list li {
            position: relative;
            padding-left: 25px;
            margin-bottom: 12px;
            line-height: 1.5;
        }
        
        .bullet-list li:before {
            content: "•";
            position: absolute;
            left: 0;
            color: #2c5282;
            font-size: 24px;
            line-height: 1;
        }
        
        .final-message {
            background: #ebf8ff;
            border-left: 4px solid #4299e1;
            padding: 20px;
            margin-top: 30px;
            font-style: italic;
            font-size: 16px;
            page-break-inside: avoid;
        }
        
        .footer {
            text-align: center;
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
            color: #718096;
            font-size: 12px;
        }
        
        /* Estilos para parágrafos */
        .section-content p {
            margin: 15px 0;
            text-align: justify;
        }
        
        /* Garante que cada seção principal não quebre */
        .section {
            page-break-inside: avoid;
        }
    </style>
</head>
<body>
    <div class="page">
        <div class="header">
            <h1>Relatório Alimentar</h1>
            <div class="subtitle">Acompanhamento inicial • Análise comportamental</div>
        </div>
        
        <div class="card">
            <h2>Informações Pessoais</h2>
            <div class="patient-info">
                <div class="info-item">
                    <span class="info-label">Nome:</span> ${pacienteDados.nome}
                </div>
                <div class="info-item">
                    <span class="info-label">Peso atual:</span> ${pacienteDados.peso} kg
                </div>
                <div class="info-item">
                    <span class="info-label">Altura:</span> ${pacienteDados.altura} cm
                </div>
            </div>
        </div>
        
        ${formatarRelatorio(relatorio)}
        
       
    </div>
</body>
</html>`;
}

function formatarRelatorio(relatorio) {
    const linhas = relatorio.split('\n');
    let html = '';
    let currentSection = '';
    let inList = false;
    
    for (let i = 0; i < linhas.length; i++) {
        let linha = linhas[i].trim();
        if (!linha) continue;
        
        // Detecta seções
        if (linha.includes('Resumo Inicial')) {
            closeCurrentSection();
            currentSection = 'resumo';
            html += `<div class="card section"><h2>Resumo Inicial</h2><div class="section-content"><p>`;
        }
        else if (linha.includes('Principais Fatores que Afetam a Alimentação')) {
            closeCurrentSection();
            currentSection = 'fatores';
            html += `<div class="card section"><h2>Principais Fatores que Afetam a Alimentação</h2><ul class="bullet-list">`;
            inList = true;
        }
        else if (linha.includes('Padrões que se Repetem')) {
            closeCurrentSection();
            currentSection = 'padroes';
            html += `<div class="card section"><h2>Padrões que se Repetem</h2><ul class="bullet-list">`;
            inList = true;
        }
        else if (linha.includes('Interpretação Prática')) {
            closeCurrentSection();
            currentSection = 'interpretacao';
            html += `<div class="card section"><h2>Interpretação Prática</h2><div class="section-content"><p>`;
        }
        else if (linha.includes('Direção para Recomeço')) {
            closeCurrentSection();
            currentSection = 'direcao';
            html += `<div class="card section"><h2>Direção para Recomeço</h2><div class="section-content"><p>`;
        }
        else if (linha.includes('Mensagem Final')) {
            closeCurrentSection();
            currentSection = 'mensagem';
        }
        // Processa conteúdo
        else if (currentSection === 'fatores' || currentSection === 'padroes') {
            if (linha.startsWith('•')) {
                html += `<li>${linha.substring(1).trim()}</li>`;
            } else if (linha) {
                html += `<li>${linha}</li>`;
            }
        }
        else if (currentSection === 'resumo' || currentSection === 'interpretacao' || currentSection === 'direcao') {
            html += `${linha} `;
        }
        else if (currentSection === 'mensagem' && linha) {
            const mensagem = linha.replace(/"/g, '').trim();
            if (mensagem) {
                html += `<div class="final-message">"${mensagem}"</div>`;
            }
        }
    }
    
    closeCurrentSection();
    
    function closeCurrentSection() {
        if (currentSection === 'fatores' || currentSection === 'padroes') {
            if (inList) {
                html += '</ul></div>';
                inList = false;
            }
        } else if (currentSection === 'resumo' || currentSection === 'interpretacao' || currentSection === 'direcao') {
            html += '</p></div></div>';
        }
        currentSection = '';
    }
    
    return html;
}

async function gerarPDF(html, pacienteDados) {
    try {
        // Configuração mais robusta do Puppeteer
        const browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu',
                '--disable-software-rasterizer'
            ]
        });
        
        const page = await browser.newPage();
        
        // Configura timeout maior
        page.setDefaultNavigationTimeout(60000); // 60 segundos
        
        // Carrega HTML direto (sem navegação)
        await page.setContent(html, {
            waitUntil: 'domcontentloaded' // Mais rápido que networkidle0
        });
        
        // Aguarda um pouco para CSS/JS
        await page.waitForFunction(() => document.readyState === 'complete');
        
        // Nome do arquivo
        const nomeArquivo = pacienteDados.nome
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9]/g, '_')
            .toLowerCase() + '.pdf';
        
        const pdfPath = path.join(__dirname, 'relatorios', nomeArquivo);
        
        await fs.mkdir(path.join(__dirname, 'relatorios'), { recursive: true });
        
        // Gera PDF
        await page.pdf({
            path: pdfPath,
            format: 'A4',
            printBackground: true,
            margin: {
                top: '2cm',
                right: '2cm',
                bottom: '2cm',
                left: '2cm'
            },
            displayHeaderFooter: false,
            preferCSSPageSize: true
        });
        
        await browser.close();
        return pdfPath;
    } catch (error) {
        console.error(`Erro ao gerar PDF para ${pacienteDados.nome}:`, error.message);
        
        // Tenta método alternativo se o primeiro falhar
        return await gerarPDFAlternativo(html, pacienteDados);
    }
}

async function gerarPDFAlternativo(html, pacienteDados) {
    try {
        // Método alternativo mais simples
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox']
        });
        
        const page = await browser.newPage();
        
        // HTML mínimo para evitar problemas
        const htmlMinimal = `<html><body>${html}</body></html>`;
        
        await page.setContent(htmlMinimal);
        
        const nomeArquivo = pacienteDados.nome
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9]/g, '_')
            .toLowerCase() + '_alt.pdf';
        
        const pdfPath = path.join(__dirname, 'relatorios', nomeArquivo);
        
        await page.pdf({
            path: pdfPath,
            format: 'A4'
        });
        
        await browser.close();
        console.log(`✅ PDF gerado (alternativo): ${nomeArquivo}`);
        return pdfPath;
    } catch (error) {
        console.error(`Falha total ao gerar PDF para ${pacienteDados.nome}`);
        return null;
    }
}

async function main() {
    console.log('🚀 Iniciando gerador de relatórios...\n');
    
    const pacientes = await buscarPacientes();
    
    if (pacientes.length === 0) {
        console.log('❌ Nenhum paciente encontrado');
        return;
    }
    
    console.log(`📋 Processando ${Math.min(pacientes.length, PACIENTES_PROCESSAR)} pacientes\n`);
    
    for (let i = 0; i < Math.min(pacientes.length, PACIENTES_PROCESSAR); i++) {
        const paciente = pacientes[i];
        const pacienteDados = extrairDadosPaciente(paciente);
        
        console.log(`👤 ${i+1}. ${pacienteDados.nome}`);
        console.log(`   📊 ${pacienteDados.peso}kg / ${pacienteDados.altura}cm`);
        
        try {
            const relatorio = await analisarPacienteComIA(pacienteDados);
            const html = criarHTML(relatorio, pacienteDados);
            const pdfPath = await gerarPDF(html, pacienteDados);
            
            if (pdfPath) {
                console.log(`   ✅ PDF: ${path.basename(pdfPath)}`);
            }
        } catch (error) {
            console.log(`   ❌ Erro: ${error.message}`);
        }
        
        console.log('');
    }
    
    console.log('🎉 Processamento concluído!');
    console.log('📁 Relatórios em: ' + path.join(__dirname, 'relatorios'));
}

main().catch(console.error);