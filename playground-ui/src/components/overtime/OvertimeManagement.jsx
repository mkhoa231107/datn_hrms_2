import React, { useState } from 'react';
import OvertimePlanList from './OvertimePlanList';
import OvertimeGrid from './OvertimeGrid';

export default function OvertimeManagement({ user, onBack }) {
    const [selectedPlan, setSelectedPlan] = useState(null);

    // DepartmentHeads (Trưởng bộ phận) go straight to the Grid/Allocation view
    const isDeptHeadOnly = user?.roles?.includes('DepartmentHead') && !user?.roles?.includes('DepartmentManager') && !user?.roles?.includes('Admin');

    if (selectedPlan || isDeptHeadOnly) {
        return (
            <OvertimeGrid 
                user={user} 
                initialPlan={selectedPlan} 
                onBack={isDeptHeadOnly ? onBack : () => setSelectedPlan(null)} 
            />
        );
    }

    return (
        <OvertimePlanList 
            user={user} 
            onSelectPlan={(plan) => setSelectedPlan(plan)} 
        />
    );
}
