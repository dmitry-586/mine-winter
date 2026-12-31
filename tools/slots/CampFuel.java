package whiteout;

import com.github.wolfiewaffle.hardcore_torches.config.Config;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.RecipeType;
import net.minecraftforge.common.ForgeHooks;

// Shared by dropped stacks, right-click refuelling and the stove's coal feeder.
public final class CampFuel {
    public static int ticks(ItemStack stack) {
        int base = ForgeHooks.getBurnTime(stack, RecipeType.f_44108_);
        if (base <= 0) return 0;
        // A saw yields four planks or eight sticks per log. Splitting a log
        // should let the player dose the fire, not multiply its burn time.
        if (stack.m_204117_(ItemTags.f_13182_)) base = 800; // logs
        if (stack.m_204117_(ItemTags.f_13168_)) base = 200; // planks
        return (int) (base * Config.campfireFuelFactor.get());
    }
}
