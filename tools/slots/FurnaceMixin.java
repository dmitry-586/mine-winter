package whiteout.slots;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.AbstractFurnaceBlock;
import net.minecraft.world.level.block.AbstractGlassBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.FurnaceBlock;
import net.minecraft.world.level.block.entity.AbstractFurnaceBlockEntity;
import net.minecraft.world.level.block.entity.FurnaceBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraftforge.common.extensions.IForgeBlockEntity;
import net.minecraftforge.common.extensions.IForgeItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Zero is the original model, including furnaces placed before this update.
@Mixin(value = AbstractFurnaceBlock.class, remap = false)
abstract class StoveModelMixin {
    @Inject(method = "m_7926_", at = @At("TAIL"))
    private void whiteout$models(StateDefinition.Builder<Block, BlockState> builder, CallbackInfo callback) {
        if ((Object) this instanceof FurnaceBlock) {
            builder.m_61104_(IntegerProperty.m_61631_("stove", 0, 6));
        }
    }
}

@Mixin(value = AbstractFurnaceBlockEntity.class, remap = false)
abstract class FurnaceMixin {
    @Shadow int f_58316_; // remaining burn time, always in vanilla ticks
    @Shadow int f_58317_; // total burn time for the flame in the menu
    @Shadow protected abstract int m_7743_(ItemStack fuel);
    @Unique private boolean whiteout$secondTick;

    @Inject(method = "m_155013_", at = @At("HEAD"), cancellable = true)
    private static void whiteout$tick(Level level, BlockPos pos, BlockState state,
                                      AbstractFurnaceBlockEntity furnace, CallbackInfo callback) {
        if (!(furnace instanceof FurnaceBlockEntity)) return;
        var self = (FurnaceMixin) (Object) furnace;
        if (self.whiteout$secondTick) return;
        var data = ((IForgeBlockEntity) furnace).getPersistentData();
        if (data.m_128441_("HobX") && self.f_58316_ <= 1 && !furnace.m_8020_(0).m_41619_()) {
            var origin = new BlockPos(data.m_128451_("HobX"), pos.m_123342_(), data.m_128451_("HobZ"));
            var fire = level.m_7702_(origin);
            if (fire instanceof FurnaceBlockEntity main && level.m_8055_(origin).m_61143_(AbstractFurnaceBlock.f_48684_) &&
                    ((IForgeBlockEntity) main).getPersistentData().m_128451_("StoveTier") >= 3) {
                self.f_58316_ = self.f_58317_ = 20;
                if (!state.m_61143_(AbstractFurnaceBlock.f_48684_))
                    level.m_46597_(pos, state.m_61124_(AbstractFurnaceBlock.f_48684_, true));
                return;
            }
        }
        int mode = data.m_128451_("StoveMode");
        if (mode == 0 || mode == 3) return; // ordinary and summer cooking
        boolean empty = furnace.m_8020_(0).m_41619_();
        if (self.f_58316_ <= 0 && furnace.m_8020_(1).m_41619_()) return;
        // Keep fractional consumption across mode changes. The Russian stove
        // cooks at normal speed and goes back to low heat when the pot is empty.
        if (mode == 1 && (empty || data.m_128451_("StoveTier") < 3)) {
            int credit = data.m_128451_("StoveCredit") + (data.m_128451_("StoveTier") >= 2 ? 5 : 6);
            data.m_128405_("StoveCredit", credit % 9);
            if (credit < 9) {
                callback.cancel();
                return;
            }
        }
        // No recipe is required for heating. Let vanilla handle all other
        // ignition, recipe matching, container items, XP and inventory changes.
        if (empty && mode != 2 && self.f_58316_ <= 0) {
            var fuel = furnace.m_8020_(1);
            if (fuel.m_41619_()) return;
            int ticks = self.m_7743_(fuel);
            if (ticks <= 0) return;
            self.f_58316_ = self.f_58317_ = ticks;
            var remainder = ((IForgeItemStack) (Object) fuel).getCraftingRemainingItem();
            fuel.m_41774_(1);
            if (fuel.m_41619_()) furnace.m_6836_(1, remainder);
            level.m_46597_(pos, state.m_61124_(AbstractFurnaceBlock.f_48684_, true));
            furnace.m_6596_();
            callback.cancel();
            return;
        }
        if (mode == 2 || mode == 4) {
            // Call the vanilla ticker twice with up-to-date lit state each time.
            callback.cancel();
            self.whiteout$secondTick = true;
            try {
                AbstractFurnaceBlockEntity.m_155013_(level, pos, state, furnace);
                AbstractFurnaceBlockEntity.m_155013_(level, pos, level.m_8055_(pos), furnace);
            } finally {
                self.whiteout$secondTick = false;
            }
        }
    }
}

// Room Climate treats skylight beneath glass as a hole in the roof. Only
// intercept its air checks, leaving solar gain and the wall flood fill intact.
@Mixin(targets = "com.sopro.roomclimate.logic.RoomAnalyzer", remap = false)
abstract class GlassRoofMixin {
    @Redirect(method = {"analyze", "isOutdoorAir"}, at = @At(value = "INVOKE",
        target = "Lnet/minecraft/server/level/ServerLevel;m_45527_(Lnet/minecraft/core/BlockPos;)Z"), require = 3)
    private static boolean whiteout$exposed(ServerLevel level, BlockPos pos) {
        if (!level.m_45527_(pos)) return false;
        int roof = level.m_6924_(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos.m_123341_(), pos.m_123343_()) - 1;
        return roof <= pos.m_123342_() ||
            !(level.m_8055_(new BlockPos(pos.m_123341_(), roof, pos.m_123343_())).m_60734_() instanceof AbstractGlassBlock);
    }
}
