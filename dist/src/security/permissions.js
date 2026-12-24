export const roleWeights = {
    HELPER: 10,
    MODERATOR: 20,
    COUNTRY_ADMIN: 30,
    GLOBAL_ADMIN: 40,
    NETWORK_OWNER: 50,
};
export function hasRequiredNetworkRole(actual, required) {
    if (!actual) {
        return false;
    }
    return roleWeights[actual] >= roleWeights[required];
}
export function isConfiguredOwner(member, ownerIds) {
    return ownerIds.includes(member.id);
}
//# sourceMappingURL=permissions.js.map