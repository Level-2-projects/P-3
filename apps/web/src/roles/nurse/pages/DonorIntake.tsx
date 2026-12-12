import React, { useState } from 'react';
import { btnPrimary } from '../../../general/components/form';
import { EmptyState, PageContainer, PageHeading } from '../../../general/components/states';
import { Stepper } from '../../../general/components/widgets';
import { IdentifyStep } from '../components/IdentifyStep';
import { ConsentStep } from '../components/ConsentStep';
import { AssessmentStep } from '../components/AssessmentStep';
import en from '../../../../messages/en/nurse.json';

const m = en.Nurse.intake;
const STEPS = ['identify', 'consent', 'assessment', 'done'] as const;

export const DonorIntake: React.FC = () => {
  const [step, setStep] = useState(0);
  const [visitId, setVisitId] = useState('');
  return (
    <PageContainer>
      <PageHeading icon="health_and_safety" title={m.title} subtitle={m.subtitle} />
      <Stepper steps={STEPS.map((s, i) => ({ label: m.steps[s], done: i < step }))} />
      {step === 0 && <IdentifyStep onStarted={(id) => { setVisitId(id); setStep(1); }} />}
      {step === 1 && <ConsentStep visitId={visitId} onDone={() => setStep(2)} />}
      {step === 2 && <AssessmentStep visitId={visitId} onDone={() => setStep(3)} />}
      {step === 3 && (
        <div className="space-y-space-md text-center">
          <EmptyState icon="task_alt" title={m.done.title} body={m.done.body} />
          <button type="button" className={btnPrimary} onClick={() => { setVisitId(''); setStep(0); }}>{m.done.next}</button>
        </div>
      )}
    </PageContainer>
  );
};
