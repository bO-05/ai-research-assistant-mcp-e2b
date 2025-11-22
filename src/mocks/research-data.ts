export const MOCK_SEARCH_RESULTS = [
  {
    url: 'https://example.com/quantum-2024',
    title: 'Quantum Computing Breakthroughs 2024',
    snippet: 'Major advances in error correction have brought practical quantum computing closer to reality...',
  },
  {
    url: 'https://example.com/ibm-quantum',
    title: 'IBM Quantum Roadmap',
    snippet: 'IBM announces 1000-qubit processor by end of 2024, marking a major milestone...',
  },
  {
    url: 'https://example.com/google-quantum',
    title: 'Google Quantum AI Advances',
    snippet: 'Google demonstrates quantum supremacy with improved error rates in 2024...',
  },
];

export const MOCK_SCRAPED_CONTENT = [
  `# Quantum Computing in 2024

Recent breakthroughs in quantum error correction have brought us closer to practical quantum computers. IBM and Google lead the race with 1000+ qubit processors.

Key developments include:
- IBM's 1000-qubit Condor processor
- Google's Willow quantum chip with improved error rates
- New error correction codes achieving 99.9% fidelity

These advances suggest practical quantum computing may arrive within the next 3-5 years.`,
  
  `# IBM Quantum Roadmap

IBM's quantum division announced ambitious plans for a 1000-qubit processor by end of 2024. The Condor processor represents a significant leap in quantum computing capability.

The roadmap includes:
- 2024: 1000+ qubit Condor processor
- 2025: Modular quantum systems
- 2026: Quantum-centric supercomputers

IBM Research is collaborating with major universities and corporations to accelerate quantum algorithm development.`,
  
  `# Google Quantum AI Progress

Google's Quantum AI lab has demonstrated significant improvements in error correction rates. The Willow quantum chip achieves 99.9% fidelity, approaching the threshold for practical quantum computing.

Key achievements:
- 72-qubit Willow processor
- Surface code error correction
- Quantum supremacy demonstrations

Google is now focusing on developing quantum algorithms for chemistry, materials science, and optimization problems.`,
];

export const MOCK_KNOWLEDGE_GRAPH = {
  entities: [
    { name: 'Quantum Computing', type: 'concept', observations: ['Approaching practical viability', 'Major advances in error correction'] },
    { name: 'IBM', type: 'organization', observations: ['Developing 1000-qubit Condor processor', 'Leading quantum hardware race'] },
    { name: 'Google Quantum AI', type: 'organization', observations: ['Achieved 99.9% fidelity with Willow chip', 'Demonstrated quantum supremacy'] },
    { name: 'Condor Processor', type: 'technology', observations: ['1000+ qubits', 'Released in 2024'] },
    { name: 'Willow Chip', type: 'technology', observations: ['72 qubits', 'Surface code error correction'] },
    { name: 'Error Correction', type: 'concept', observations: ['Critical for practical quantum computing', '99.9% fidelity achieved'] },
  ],
  relations: [
    { from: 'IBM', to: 'Quantum Computing', type: 'researches' },
    { from: 'Google Quantum AI', to: 'Quantum Computing', type: 'researches' },
    { from: 'IBM', to: 'Condor Processor', type: 'develops' },
    { from: 'Google Quantum AI', to: 'Willow Chip', type: 'develops' },
    { from: 'Condor Processor', to: 'Quantum Computing', type: 'enables' },
    { from: 'Willow Chip', to: 'Error Correction', type: 'implements' },
  ],
};
