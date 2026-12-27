# ELKA offline professional design knowledge (v1)

This standalone pure ES module is curated from the actual v0.99 model, planner, review and technical-export source. It is not a substitute for the canonical checker and does not make live AI calls. The terminology is bilingual (EN/AR). No customer/project records, provider keys, external proprietary knowledge, approved price claims or competitor specifications are included.

## API

```js
import {retrieveDesignKnowledge, formatDesignKnowledge, knowledgeCatalogueSummary} from './design-knowledge.mjs';
const context = retrieveDesignKnowledge({kind:'kitchen', preferences:['luxury','storage','access'], limit:16, lang:'en'});
const text = formatDesignKnowledge({kind:'wardrobe', preferences:['storage'], lang:'ar'});
const catalogue = knowledgeCatalogueSummary();
```

- Select only supported canonical room kinds and preferences from `KNOWLEDGE_PREFERENCES`, EN/AR and limit 6–24. This interface does not accept user text or room measurements. Unknown selections fail closed.
- Retrieval prioritizes kind-specific and matching preference rules with stable ordering. Six mandatory geometry, site, operation, financial and qualified review gates always appear first. Result records contain ID, classification, topic labels, exact source module/symbol, localized concise guidance, optional typed facts. All results are copies.
- `canonical` means existing implemented software rules, not certified construction. `advisory` means design preferences or concept access/ergonomic targets, not building codes or guaranteed installation. `management-required` means commercial, material, hardware, service, structural, factory or safety confirmation remains unresolved.
- Catalogue summary contains only actual type/category/default W/H/D and price scope; no price values. It is not an inventory list, actual availability or proof every possible configuration is supported.
- Runtime integration must call actual model validation, review, operation checking and estimate on the resulting exact revision. Never rely on this knowledge summary for geometry or budget proof. User locks and requests remain authoritative within safe validation.
- This module deliberately does not add a provider, tool schema, server or client prompt integration; future integration may choose which records to include within its own token budget. No claim of live AI design quality is made.

## Verification

Run `node --test design-knowledge.test.mjs`. Tests cover every canonical room type, both languages, deterministic preference retrieval, facts against imported source constants, mandatory gates, invalid/unsanitized topic refusal and source immutability.

### Integrated offline candidate 0.100
The server includes a bounded selection of these rules only in the injected
GPT-OSS fixture transport; the default deployed handler remains blocked.
The read-only bilingual browser panel displays actual selected records by
room and topic. It does not call or train an AI, modify projects, upload
anything or store approved commercial data. No live preview was changed.
