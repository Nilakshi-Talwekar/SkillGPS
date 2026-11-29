import SkillGraph from '../../SkillGraph.jsx';
import { useSkillGPS } from '../../store.jsx';

export default function SkillMapTab() {
  const {
    skills,
    requiredIds,
    learned,
    result,
    markSkillLearned,
    resetLearnedSkills,
  } = useSkillGPS();

  return (
    <section className="card graph-card">
      <SkillGraph
        skills={skills}
        requiredIds={requiredIds}
        learned={learned}
        canReset={learned.size > result.have.length}
        onLearn={markSkillLearned}
        onReset={resetLearnedSkills}
      />
    </section>
  );
}
