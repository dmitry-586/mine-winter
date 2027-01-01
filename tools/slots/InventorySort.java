package whiteout;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import net.minecraft.world.Container;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.AbstractFurnaceMenu;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.CraftingMenu;
import net.minecraft.world.inventory.InventoryMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import nuparu.tinyinv.world.inventory.SlotUtils;

// The client identifies a slot. Only the server reads and rearranges its contents.
public final class InventorySort {
    private static boolean eligible(Player player, Slot slot, Container target) {
        if (slot.getClass() != Slot.class || slot.f_40218_ != target || !slot.m_6659_()) return false;
        int index = slot.m_150661_();
        return target != player.m_150109_() ||
                (index >= 9 && index < 36 && !SlotUtils.shouldRemoveSlot(player, index));
    }

    private static int category(ItemStack stack) {
        if (stack.m_41720_() instanceof BlockItem) return 0;
        if (stack.m_41763_()) return 1; // tools and equipment
        if (stack.m_41720_().m_41472_()) return 2; // food
        return 3;
    }

    private static void collect(List<ItemStack> stacks, ItemStack source) {
        if (source.m_41619_()) return;
        ItemStack rest = source.m_41777_();
        if (rest.m_41753_()) {
            for (ItemStack other : stacks) {
                if (!ItemStack.m_150942_(other, rest)) continue;
                int count = Math.min(other.m_41741_() - other.m_41613_(), rest.m_41613_());
                if (count <= 0) continue;
                other.m_41769_(count);
                rest.m_41774_(count);
                if (rest.m_41619_()) return;
            }
        }
        stacks.add(rest);
    }

    public static boolean sort(Player player, int menuId, int slotId) {
        AbstractContainerMenu menu = player.f_36096_;
        if (menu.f_38840_ != menuId || slotId < 0 || slotId >= menu.f_38839_.size()
                || player.m_5833_() || player.m_7500_() || !menu.m_142621_().m_41619_()
                || !menu.m_6875_(player)) return false;
        if (!(menu instanceof InventoryMenu || menu instanceof CraftingMenu
                || menu instanceof AbstractFurnaceMenu || menu.getClass() == ChestMenu.class)) return false;
        Slot hovered = menu.m_38853_(slotId);
        Container target = hovered.f_40218_;
        if (target != player.m_150109_() && !(menu instanceof ChestMenu chest && target == chest.m_39261_()))
            return false;
        if (!eligible(player, hovered, target)) return false;
        if (player.m_9236_().f_46443_) return true;

        List<Slot> slots = new ArrayList<>();
        List<ItemStack> stacks = new ArrayList<>();
        for (Slot slot : menu.f_38839_) {
            if (!eligible(player, slot, target)) continue;
            if (!slot.m_8010_(player)) return false;
            slots.add(slot);
            collect(stacks, slot.m_7993_());
        }
        stacks.sort(Comparator.comparingInt(InventorySort::category)
                .thenComparingInt(stack -> Item.m_41393_(stack.m_41720_())));

        // Validate the entire layout before changing even one slot.
        for (int i = 0; i < stacks.size(); i++) {
            ItemStack stack = stacks.get(i);
            Slot slot = slots.get(i);
            if (!slot.m_5857_(stack) || stack.m_41613_() > slot.m_5866_(stack)) return false;
        }
        for (int i = 0; i < slots.size(); i++) {
            ItemStack stack = i < stacks.size() ? stacks.get(i) : ItemStack.f_41583_;
            Slot slot = slots.get(i);
            if (!ItemStack.m_41728_(slot.m_7993_(), stack)) slot.m_5852_(stack);
        }
        menu.m_38946_();
        return true;
    }
}
