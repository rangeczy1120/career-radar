// Sections paraphrase the posting and pair it with a role-specific preparation plan.
const lines = value => value ? value.split('|') : [];
export const detail = (duties, requirements, extras, conditions, match, rewrite, plan, deliverable, interview) => ({
  duties: lines(duties), requirements: lines(requirements), extras: lines(extras), conditions: lines(conditions),
  match: lines(match), rewrite: lines(rewrite), plan: lines(plan), deliverable, interview,
});

export const details = {};
