function startGuideTour(role, menuItems) {
    const steps = menuItems
        .filter(item => document.querySelector(`[data-tour="${item.key}"]`))
        .map(item => ({
            element: `[data-tour="${item.key}"]`,
            popover: { title: item.label, description: item.tourText }
        }));
    if (steps.length === 0) return;
    const driverObj = window.driver.js.driver({
        showProgress: true,
        nextBtnText: 'Selanjutnya',
        prevBtnText: 'Kembali',
        doneBtnText: 'Selesai',
        steps
    });
    driverObj.drive();
    return driverObj;
}
