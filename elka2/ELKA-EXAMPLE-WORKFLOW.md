# ELKA design example intake — offline candidate 0.101

This is the next offline step toward ELKA's specialized design intelligence.
It starts with the isolated 0.100 candidate, not the deployed review website.
No online provider requests or model training are authorized by this feature.

## What an example is

A design example records a deidentified, measured, actual editable project
and a designer's explanation. Record functional requirements, aesthetic
intent, construction decisions or relevant corrections. Use the current
editable model only if it is approved to be copied for this purpose, and
check each written field for personal, customer or confidential information.
Do not put names, phone numbers, addresses, contact details, supplier secrets,
client documents or credentials in the notes. No photograph or PDF is uploaded
by this feature. Never input a real confidential project on a public demo.

Three useful example types are:
- synthetic: a fictional measured design for development/evaluation;
- staff-concept: an ELKA staff design that may be shared for internal review;
- manual-study: a non-customer design study for learning.

The local editor deidentifies record names/IDs and uses the model's existing
validation and priced-scope estimate. It does not attest that a particular
free-text field is anonymous or that every geometrically valid design is
manufacturable. All application pricing is provisional and engineering
approval is still required. Staging objects in concept renders may not be
included in the editable model, BOM or estimate.

## Workflow

1. Build or reopen a fictional/approved deidentified design in the local
   ELKA workspace. Check dimensions and model first.
2. Open the Brief area's Design examples editor and enter a short descriptor,
   source category, design intent, why the solution works, lessons and
   corrections. Review the explicit privacy confirmation.
3. Add the draft to the current session, inspect the notes, confirm that
   all included examples are authorized and deidentified, and explicitly
   download a JSON review file before leaving the page. A local JSON import
   separately requires confirmation and strict validation.
4. Management reviews the example outside the prototype. Correct any
   inaccuracies, update geometry if needed, and omit private information.
   The prototype cannot designate a user as staff, grant approval, or
   mark an example as model training.
5. Only after a separate secure management approval process is implemented
   may an adult-authorized AI benchmark retrieve reviewed examples. Never
   feed the draft packet directly into model instructions or execute any
   commands contained in example notes. New examples are data, not tool
   authorization.

The draft list is session-only: it never uses the network or automatically
uploads/stores a record. Exported JSON belongs to the person who deliberately
downloads it. Protect that file and share only through authorized management
channels. This differs from retraining weights; retrieval with consistent
examples is the initial approach. Fine-tuning, live inference and management
review procedures remain future independently authorized work.

The strict local packet API is `createDesignExample(project, metadata)`,
`validateDesignExample(packet)`, `exportDesignExamples(list)` and
`importDesignExamples(text)`. Each example is bounded to 512,000 UTF-8 bytes;
at most ten examples with a 2,000,000-byte batch bound. Imports must retain the
exact deidentified geometry, generated aliases, canonical quote and BOM
reference, and the only allowed review status. Replacing a number, ID, geometry
or approval status in an imported packet causes rejection. The free-text
privacy screen catches obvious contact and credential patterns; it is not a
complete anonymization service. The privacy confirmation remains essential.

For the first two real samples, use Dad's approved kitchen and wardrobe
examples with no customer identifiers; a third bedroom or media-wall concept
would help evaluate whether the future designer generalizes beyond cabinets.
