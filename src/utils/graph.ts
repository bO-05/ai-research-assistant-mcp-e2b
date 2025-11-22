export interface Entity {
  name: string;
  type: string;
  observations: string[];
}

export interface Relation {
  from: string;
  to: string;
  type: string;
}

export interface KnowledgeGraph {
  entities: Entity[];
  relations: Relation[];
  sources: any[];
  timestamp: string;
}

export function mergeGraphs(existing: KnowledgeGraph, newData: KnowledgeGraph): KnowledgeGraph {
  // Merge entities (deduplicate by name)
  const entityMap = new Map<string, Entity>();
  
  for (const entity of [...existing.entities, ...newData.entities]) {
    if (entityMap.has(entity.name)) {
      const current = entityMap.get(entity.name)!;
      // Merge observations, removing duplicates
      const obsSet = new Set([...current.observations, ...entity.observations]);
      current.observations = Array.from(obsSet);
    } else {
      entityMap.set(entity.name, { ...entity, observations: [...entity.observations] });
    }
  }
  
  // Merge relations (deduplicate by from-to-type)
  const relationSet = new Set<string>();
  const relations: Relation[] = [];
  
  for (const rel of [...existing.relations, ...newData.relations]) {
    const key = `${rel.from}|${rel.to}|${rel.type}`;
    if (!relationSet.has(key)) {
      relationSet.add(key);
      relations.push(rel);
    }
  }
  
  return {
    entities: Array.from(entityMap.values()),
    relations,
    sources: [...existing.sources, ...newData.sources],
    timestamp: new Date().toISOString(),
  };
}

export function graphToText(graph: KnowledgeGraph): string {
  let output = '📊 Knowledge Graph\n\n';
  
  output += '📍 Entities:\n';
  graph.entities.forEach(e => {
    output += `  • ${e.name} [${e.type}]\n`;
    e.observations.forEach(obs => {
      output += `    - ${obs}\n`;
    });
  });
  
  output += '\n🔗 Relations:\n';
  graph.relations.forEach(r => {
    output += `  • ${r.from} --[${r.type}]--> ${r.to}\n`;
  });
  
  output += `\n📚 Sources: ${graph.sources.length}\n`;
  output += `🕒 Last updated: ${new Date(graph.timestamp).toLocaleString()}\n`;
  
  return output;
}
