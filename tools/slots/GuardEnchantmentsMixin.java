package whiteout.slots;

import java.util.Set;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentCategory;
import org.spongepowered.asm.mixin.Mixin;

// Keep registry entries for compatibility, but let skills own shield upgrades.
@Mixin(targets = {
    "com.capshield.enchantment.ShieldRangeEnchantment",
    "com.capshield.enchantment.MultiStrikeEnchantment",
    "com.capshield.enchantment.HeroicMomentumEnchantment",
    "com.capshield.enchantment.VibraniumResonanceEnchantment"
}, remap = false)
abstract class GuardEnchantmentsMixin extends Enchantment {
    private GuardEnchantmentsMixin(Rarity rarity, EnchantmentCategory category) {
        super(rarity, category, new EquipmentSlot[0]);
    }

    @Override public boolean m_6592_() { return false; } // discoverable
    @Override public boolean m_6594_() { return false; } // tradeable
    public boolean allowedInCreativeTab(Item item, Set<EnchantmentCategory> categories) { return false; }
}
