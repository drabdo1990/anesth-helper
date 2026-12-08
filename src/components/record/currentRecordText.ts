import { useAppStore } from '../../store/useAppStore';
import { useRecordStore } from '../../store/useRecordStore';
import { buildAppData, buildRecordText } from '../../lib/recordText';

/** Builds the full record text; reads the stores at the moment it is called. */
export const currentRecordText = (): string => {
  const a = useAppStore.getState();
  const app = buildAppData({
    patient: a.patient,
    asaClass: a.asaClass,
    asaEmergency: a.asaEmergency,
    fastingStatus: a.fastingStatus,
    scoreAnswers: a.scoreAnswers,
    medsTaken: a.medsTaken,
    medsDrugsPicked: a.medsDrugsPicked,
    anesthesiaTypes: a.anesthesiaTypes,
    laAdmins: a.laAdmins,
    blockReadings: a.blockReadings,
    guidelineSet: a.guidelineSet,
  });
  return buildRecordText(useRecordStore.getState().entries, app);
};
