// Utility to calculate total fee from custom fields
// Expects an array of custom field objects with `type` and `value` properties.
// Only fields of type "number" are summed.
export const calculateTotalFee = (customFields: Array<{ label: string; type: string; value: string }>): number => {
  const feeFields = customFields.filter(
    (cf) => cf.type === "number" && /fee/i.test(cf.label)
  );
  return feeFields.reduce((sum, cf) => {
    const val = parseFloat(cf.value);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);
};
