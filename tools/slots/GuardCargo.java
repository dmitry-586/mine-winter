package whiteout;

import net.minecraft.core.NonNullList;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.world.ContainerHelper;
import net.minecraft.world.Containers;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.ItemStack;

// One inventory per sled, even when two players have it open. The stacks are
// saved to the sled on every change, including shift-clicks and stack splits.
public final class GuardCargo extends SimpleContainer {
    private final Entity sled;

    private GuardCargo(Entity sled, CompoundTag data, int size) {
        super(size);
        this.sled = sled;
        var items = NonNullList.m_122780_(size, ItemStack.f_41583_);
        ContainerHelper.m_18980_(data, items);
        for (int i = 0; i < size; i++) m_6836_(i, items.get(i));
        m_19164_(container -> {
            for (int i = 0; i < size; i++) items.set(i, container.m_8020_(i));
            ContainerHelper.m_18973_(data, items);
        });
    }

    private static GuardCargo find(Entity sled) {
        for (Player viewer : sled.m_9236_().m_6907_()) {
            if (viewer.f_36096_ instanceof ChestMenu menu && menu.m_39261_() instanceof GuardCargo cargo
                    && cargo.sled == sled) return cargo;
        }
        return null;
    }

    public static boolean busy(Entity sled) {
        return find(sled) != null;
    }

    public static void open(Player user, Entity sled, CompoundTag data, int rows) {
        var existing = find(sled);
        var cargo = existing != null ? existing : new GuardCargo(sled, data, rows * 9);
        var type = switch (rows) {
            case 1 -> MenuType.f_39957_;
            case 3 -> MenuType.f_39959_;
            default -> MenuType.f_39960_;
        };
        user.m_5893_(new SimpleMenuProvider((id, inventory, player) ->
            new ChestMenu(type, id, inventory, cargo, rows), Component.m_237113_("Грузовые сани")));
    }

    public static void drop(Entity sled, CompoundTag data, int rows) {
        var existing = find(sled);
        Containers.m_18998_(sled.m_9236_(), sled, existing != null ? existing : new GuardCargo(sled, data, rows * 9));
    }

    @Override public boolean m_6542_(Player player) {
        return !sled.m_213877_() && sled.m_9236_() == player.m_9236_() && sled.m_20280_(player) <= 25;
    }
}
